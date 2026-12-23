// Last-resort recovery: turns off two-step sign-in for one staff account, for when the
// only admin lost both their phone and their backup codes. Any other time, an admin does
// this from Admin > Users > the person > "Reset two-step sign-in".
//
// Run from your computer, like the migrations:
//   DATABASE_URL="<database>" node scripts/reset-two-factor.mjs person@example.com
// The person sets it up again at their next sign-in, and every session they had ends.
import { PrismaClient } from "@prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes("@")) {
  console.error("Usage: node scripts/reset-two-factor.mjs person@example.com");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true, totpEnabledAt: true } });
  if (!user) {
    console.error(`No account with the email ${email}.`);
    process.exit(1);
  }
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, sessionsRevokedAt: now } }),
    prisma.backupCode.deleteMany({ where: { userId: user.id } }),
    prisma.mobileSession.deleteMany({ where: { userId: user.id } }),
  ]);
  console.log(`Two-step sign-in was ${user.totpEnabledAt ? "reset" : "not set up, nothing to reset, but sessions were ended"} for ${email} (${user.role}).`);
} finally {
  await prisma.$disconnect();
}
