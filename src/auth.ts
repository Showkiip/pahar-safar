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
  }
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { identifier: {}, password: {} },
      async authorize(credentials) {
        const where = normalizeIdentifier(String(credentials?.identifier ?? ""));
        const password = String(credentials?.password ?? "");
        if (!where || !password) return null;
        const user = await prisma.user.findUnique({ where: "email" in where ? { email: where.email } : { phone: where.phone } });
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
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
      return session;
    },
  },
});
