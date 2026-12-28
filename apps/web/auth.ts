import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { loginWithPassword } from "@/lib/api";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.NEXTAUTH_SECRET ?? (process.env.NODE_ENV === "development" ? "development-only-attendly-auth-secret-change-me" : undefined),
  session: {
    strategy: "jwt"
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "");
        const password = String(credentials?.password ?? "");
        if (!email || !password) {
          return null;
        }

        try {
          const response = await loginWithPassword(email, password);
          return {
            id: response.user.id,
            name: response.user.name,
            email: response.user.email,
            role: response.user.role,
            externalId: response.user.externalId,
            department: response.user.department?.name,
            accessToken: response.access_token
          };
        } catch {
          return null;
        }
      }
    })
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: string }).role;
        token.externalId = (user as { externalId?: string }).externalId;
        token.department = (user as { department?: string }).department;
        token.accessToken = (user as { accessToken?: string }).accessToken;
      }
      return token;
    },
    session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.sub ?? "",
        role: token.role,
        externalId: token.externalId,
        department: token.department,
        accessToken: token.accessToken
      } as typeof session.user;
      return session;
    }
  },
  pages: {
    signIn: "/login"
  }
});
