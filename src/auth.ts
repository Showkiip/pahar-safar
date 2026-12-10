import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { normalizeIdentifier } from "@/lib/format";

declare module "next-auth" {
  interface User {
    role?: Role;
  }
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
    // When this sign-in happened, so sessions from before a password change can be refused.
    authAt: number;
  }
}

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

// Compared against when the account does not exist, so a wrong email takes as long as
// a wrong password and response times do not reveal who is registered.
const DUMMY_HASH = "$2b$12$bf76heSwGt9bv9g3KZP4cebEonaKo8revM2Lm/YEN7VuRNe1QyynG";

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  session: { strategy: "jwt", maxAge: 14 * 24 * 3600 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { identifier: {}, password: {} },
      async authorize(credentials) {
        const where = normalizeIdentifier(String(credentials?.identifier ?? ""));
        const password = String(credentials?.password ?? "").slice(0, 200);
        if (!where || !password) return null;
        const user = await prisma.user.findUnique({ where: "email" in where ? { email: where.email } : { phone: where.phone } });
        const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user) return null;
        if (user.lockedUntil && user.lockedUntil > new Date()) return null;
        if (user.suspendedAt) return null;

        if (!ok) {
          const failed = user.failedLogins + 1;
          await prisma.user.update({
            where: { id: user.id },
            data:
              failed >= MAX_FAILED_LOGINS
                ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
                : { failedLogins: failed },
          });
          return null;
        }
        await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.authAt = Date.now();
      } else if (trigger === "update" && typeof token.uid === "string") {
        // The update payload can come from the browser, so re-read the role.
        const fresh = await prisma.user.findUnique({ where: { id: token.uid }, select: { role: true } });
        if (fresh) token.role = fresh.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = token.role as Role;
      session.authAt = typeof token.authAt === "number" ? token.authAt : 0;
      return session;
    },
  },
});
