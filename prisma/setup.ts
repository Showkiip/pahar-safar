import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { ensureBaseData } from "./base-data";

// Prepares a new production database: services, places and the first admin account.
// Adds no sample data and can be run again safely. Run with: npm run db:setup
//
// Needs ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters), ADMIN_NAME optional.
const prisma = new PrismaClient();

async function main() {
  await ensureBaseData(prisma);
  console.log("Services and places are ready.");

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email) {
    console.log("ADMIN_EMAIL not set, so no admin account was created.");
    return;
  }
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters.");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // Never silently changes the password or role of an account that already exists.
    console.log(existing.role === "ADMIN" ? `Admin ${email} already exists.` : `${email} exists but is not an admin. Nothing changed.`);
    return;
  }
  await prisma.user.create({
    data: { name: process.env.ADMIN_NAME?.trim() || "Site Admin", email, passwordHash: await bcrypt.hash(password, 12), role: "ADMIN", emailVerifiedAt: new Date() },
  });
  console.log(`Created admin ${email}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
