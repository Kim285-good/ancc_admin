import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { SocialButtons } from "./SocialButtons";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold text-accent">열방교회</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">관리자 로그인</h1>
        <p className="mt-2 text-sm text-muted">관리자 권한이 있는 홈페이지 계정으로 로그인하세요.</p>
        <div className="mt-8">
          {/* useSearchParams 를 쓰므로 Suspense 로 감쌉니다 */}
          <Suspense fallback={<div className="h-64" />}>
            <LoginForm />
          </Suspense>
          <SocialButtons />
        </div>
      </div>
    </div>
  );
}
