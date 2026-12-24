import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { ACTIVE_BOOKING, CONFIRM_WORD, DELETED_NAME, confirmationOk, deletionBlocker, filesToRemove } from "./account-deletion";
import { prisma } from "./db";
import { rateLimit } from "./rate-limit";
import { deletePrivateDocument, deletePublicFile } from "./storage";
import { t } from "./strings";

export type DeletionResult = { error?: string; fieldErrors?: Record<string, string>; done?: boolean };

// Counts what still stops the account from being deleted. Shared by the page that asks
// and the action that deletes, so both say the same thing.
export async function deletionBlockerFor(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, deletedAt: true, vendor: { select: { id: true } } },
  });
  if (!user) return t.account.deletion.alreadyDeleted;
  const [activeTrips, activeVendorBookings] = await Promise.all([
    prisma.booking.count({ where: { touristId: userId, status: { in: ACTIVE_BOOKING } } }),
    user.vendor ? prisma.booking.count({ where: { listing: { vendorId: user.vendor.id }, status: { in: ACTIVE_BOOKING } } }) : 0,
  ]);
  return deletionBlocker({ role: user.role, deleted: !!user.deletedAt, activeTrips, activeVendorBookings });
}

// Deletes the account after checking the password and the typed confirmation. Shared by
// the website and the app; the caller signs the person out of the device they are on.
export async function deleteAccount(userId: string, rawPassword: string, typed: string): Promise<DeletionResult> {
  const d = t.account.deletion;
  // The password is checked here, so tries are limited like sign-in.
  if (!(await rateLimit(`delete-account:${userId}`, 5, 3600))) return { error: d.tooManyTries };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, deletedAt: true, vendor: { select: { id: true } } },
  });
  if (!user || user.deletedAt) return { error: d.alreadyDeleted };

  const fieldErrors: Record<string, string> = {};
  if (!(await bcrypt.compare(rawPassword.slice(0, 200), user.passwordHash))) fieldErrors.password = t.auth.errors.currentPassword;
  if (!confirmationOk(typed)) fieldErrors.confirm = d.confirmWrong(CONFIRM_WORD);
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const blocker = await deletionBlockerFor(userId);
  if (blocker) return { error: blocker };

  const vendorId = user.vendor?.id ?? null;
  const [kycDocs, vendorDocs, listings, sent] = await Promise.all([
    prisma.kycDocument.findMany({ where: { kyc: { userId } }, select: { storageKey: true } }),
    vendorId ? prisma.vendorDocument.findMany({ where: { vendorId }, select: { storageKey: true } }) : [],
    vendorId ? prisma.listing.findMany({ where: { vendorId }, select: { photos: true, files: true } }) : [],
    prisma.message.findMany({ where: { senderId: userId }, select: { id: true, attachments: true } }),
  ]);
  const withFiles = sent.filter((m) => Array.isArray(m.attachments) && m.attachments.length > 0);
  const files = filesToRemove({
    kycKeys: kycDocs.map((doc) => doc.storageKey),
    vendorDocKeys: vendorDocs.map((doc) => doc.storageKey),
    listings,
    messageAttachments: withFiles.map((m) => m.attachments),
  });

  const now = new Date();
  // A password nobody knows, so the row can never be signed in to again.
  const unusable = await bcrypt.hash(randomBytes(32).toString("base64url"), 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        name: DELETED_NAME,
        email: null,
        phone: null,
        emailVerifiedAt: null,
        passwordHash: unusable,
        deletedAt: now,
        // Ends every website session; app sessions are removed below.
        sessionsRevokedAt: now,
        notifyExternal: false,
        failedLogins: 0,
        lockedUntil: null,
        totpSecret: null,
        totpEnabledAt: null,
        totpLastStep: null,
      },
    }),
    prisma.mobileSession.deleteMany({ where: { userId } }),
    prisma.authToken.deleteMany({ where: { userId } }),
    prisma.backupCode.deleteMany({ where: { userId } }),
    prisma.notification.deleteMany({ where: { userId } }),
    prisma.contactBlock.deleteMany({ where: { userId } }),
    // The identity check goes with its documents (they cascade).
    prisma.kyc.deleteMany({ where: { userId } }),
    // Bookings stay for the record, without the phone number and what they wrote.
    prisma.booking.updateMany({ where: { touristId: userId }, data: { contactPhone: "", message: null, answers: [] } }),
    prisma.tripRequest.updateMany({ where: { touristId: userId }, data: { contactPhone: "" } }),
    prisma.tripRequest.updateMany({ where: { touristId: userId, status: "OPEN" }, data: { status: "CLOSED" } }),
    prisma.offer.updateMany({ where: { request: { touristId: userId }, status: "ACTIVE" }, data: { status: "DECLINED" } }),
    prisma.message.updateMany({ where: { id: { in: withFiles.map((m) => m.id) } }, data: { attachments: [] } }),
    ...(vendorId
      ? [
          prisma.vendor.update({
            where: { id: vendorId },
            data: { displayName: DELETED_NAME, phone: null, payoutMethod: null, payoutAccount: null, verificationNote: null },
          }),
          prisma.vendorDocument.deleteMany({ where: { vendorId } }),
          // Taken down: drafts are not shown anywhere, and past bookings still point here.
          prisma.listing.updateMany({ where: { vendorId }, data: { status: "DRAFT", photos: [], files: [] } }),
          prisma.offer.updateMany({ where: { vendorId, status: "ACTIVE" }, data: { status: "WITHDRAWN" } }),
          prisma.membership.deleteMany({ where: { OR: [{ companyId: vendorId }, { memberId: vendorId }] } }),
        ]
      : []),
  ]);

  // Files go only after the rows are updated, so a failed delete keeps them.
  await Promise.all([...files.privateKeys.map(deletePrivateDocument), ...files.publicUrls.map(deletePublicFile)]);
  return { done: true };
}
