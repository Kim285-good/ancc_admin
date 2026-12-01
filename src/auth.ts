import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { isDbConfigured } from "@/lib/db/mongodb";
import { verifyAdmin } from "@/lib/auth/users";

/**
 * NextAuth (Auth.js v5) 설정 — 관리자 전용
 *
 * - 이메일/비밀번호로만 로그인하며, users 컬렉션에서 role 이 "admin" 인 회원만 통과합니다.
 * - 세션은 JWT(쿠키). 권한은 페이지마다 requireAdmin() 으로 DB에서 다시 확인합니다.
 * - 쿠키 이름을 홈페이지(ancc)와 다르게 둡니다. localhost 에서 두 앱을 함께 띄우면
 *   쿠키가 포트를 구분하지 않아 서로의 세션을 덮어쓰기 때문입니다.
 */

const cookie = (name: string) => ({ name: `ancc-admin.${name}` });

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        if (!isDbConfigured()) return null;
        const email = typeof credentials.email === "string" ? credentials.email : "";
        const password = typeof credentials.password === "string" ? credentials.password : "";
        if (!email || !password) return null;
        return verifyAdmin(email, password);
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  cookies: {
    sessionToken: cookie("session-token"),
    callbackUrl: cookie("callback-url"),
    csrfToken: cookie("csrf-token"),
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.name = user.name;
        token.email = user.email;
        delete token.picture;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = String(token.uid ?? "");
      return session;
    },
  },
});
