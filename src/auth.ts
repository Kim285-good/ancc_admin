import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Kakao from "next-auth/providers/kakao";
import Naver from "next-auth/providers/naver";
import type { Provider } from "next-auth/providers";
import { isDbConfigured } from "@/lib/db/mongodb";
import { findAdminByAccount, verifyAdmin, type AdminUser } from "@/lib/auth/users";

/**
 * NextAuth (Auth.js v5) 설정 — 관리자 전용
 *
 * - 이메일/비밀번호 또는 카카오/네이버/구글로 로그인하며, users 컬렉션에서 role 이 "admin" 인 회원만 통과합니다.
 * - 소셜 로그인은 홈페이지(ancc)와 같은 앱 키를 써야 같은 계정으로 인식됩니다. (.env 의 AUTH_KAKAO_ID 등)
 *   관리자 페이지에서는 회원을 새로 만들지 않습니다. 홈페이지에 가입·연결된 계정만 로그인할 수 있습니다.
 * - 세션은 JWT(쿠키). 권한은 페이지마다 requireAdmin() 으로 DB에서 다시 확인합니다.
 * - 쿠키 이름을 홈페이지와 다르게 둡니다. localhost 에서 두 앱을 함께 띄우면
 *   쿠키가 포트를 구분하지 않아 서로의 세션을 덮어쓰기 때문입니다.
 */

export const socialProviders = [
  { id: "kakao", label: "카카오로 로그인", enabled: Boolean(process.env.AUTH_KAKAO_ID) },
  { id: "naver", label: "네이버로 로그인", enabled: Boolean(process.env.AUTH_NAVER_ID) },
  { id: "google", label: "Google로 로그인", enabled: Boolean(process.env.AUTH_GOOGLE_ID) },
] as const;

export type SocialProviderId = (typeof socialProviders)[number]["id"];

const providers: Provider[] = [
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
];
if (process.env.AUTH_KAKAO_ID) providers.push(Kakao);
if (process.env.AUTH_NAVER_ID) providers.push(Naver);
if (process.env.AUTH_GOOGLE_ID) providers.push(Google);

const cookie = (name: string) => ({ name: `ancc-admin.${name}` });

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  cookies: {
    sessionToken: cookie("session-token"),
    callbackUrl: cookie("callback-url"),
    csrfToken: cookie("csrf-token"),
    pkceCodeVerifier: cookie("pkce.code_verifier"),
    state: cookie("state"),
    nonce: cookie("nonce"),
  },
  callbacks: {
    /** 소셜 로그인: 홈페이지에서 이 계정과 연결된 관리자 회원이 있을 때만 통과시킵니다. */
    async signIn({ user, account }) {
      if (!account || account.type === "credentials") return true;
      if (!isDbConfigured()) return "/login?error=NoDatabase";

      const admin = await findAdminByAccount(account.provider, account.providerAccountId);
      if (!admin) return "/login?error=NotAdmin";
      // jwt 콜백에서 우리 DB의 id 를 쓰도록 넘겨줍니다.
      Object.assign(user, admin);
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        const u = user as AdminUser;
        token.uid = u.id;
        token.name = u.name;
        token.email = u.email;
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
