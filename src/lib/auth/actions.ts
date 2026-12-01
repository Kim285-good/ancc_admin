"use server";

import { AuthError } from "next-auth";
import { signIn, signOut, socialProviders, type SocialProviderId } from "@/auth";
import { isDbConfigured } from "@/lib/db/mongodb";

export type LoginState = { email?: string; message?: string } | undefined;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { email, message: "이메일과 비밀번호를 입력해 주세요." };
  if (!isDbConfigured()) return { email, message: "데이터베이스가 연결되지 않았습니다. .env 의 MONGODB_URI 를 확인하세요." };

  try {
    await signIn("credentials", { email, password, redirectTo: "/members" });
  } catch (err) {
    // redirect 는 에러 형태로 던져지므로, 인증 실패(AuthError)만 잡고 나머지는 다시 던집니다.
    if (err instanceof AuthError) {
      return { email, message: "이메일 또는 비밀번호가 올바르지 않거나 관리자 권한이 없습니다." };
    }
    throw err;
  }
}

export async function socialLogin(provider: SocialProviderId) {
  // 클라이언트에서 넘어온 값이므로 켜져 있는 제공자인지 확인
  if (!socialProviders.some((p) => p.id === provider && p.enabled)) throw new Error("지원하지 않는 로그인 방식입니다.");
  await signIn(provider, { redirectTo: "/members" });
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
