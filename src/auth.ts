import type { Role } from "@prisma/client";
import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { checkCredentials } from "@/lib/credentials";
import { clientIp } from "@/lib/rate-limit";
import { prisma } from "@/lib/db";

declare module "next-auth" {
  interface User {
    role?: Role;
    // True when this sign-in passed the authenticator-code step.
    mfa?: boolean;
  }
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
    // When this sign-in happened, so sessions from before a password change can be refused.
    authAt: number;
    // Whether this sign-in passed the authenticator-code step. Staff need it for staff powers.
    mfa: boolean;
  }
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  session: { strategy: "jwt", maxAge: 14 * 24 * 3600 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { identifier: {}, password: {}, code: {} },
      async authorize(credentials) {
        const ip = await clientIp();
        const result = await checkCredentials(String(credentials?.identifier ?? ""), String(credentials?.password ?? ""), ip, String(credentials?.code ?? ""));
        return result.ok ? { ...result.user, mfa: result.mfa } : null;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.authAt = Date.now();
        token.mfa = user.mfa === true;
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
      session.mfa = token.mfa === true;
      return session;
    },
  },
});
