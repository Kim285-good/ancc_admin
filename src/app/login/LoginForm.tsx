"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { login } from "@/lib/auth/actions";

/** /login?error=... 로 돌아올 때 보여줄 문구 */
const errorMessages: Record<string, string> = {
  NotAdmin: "관리자 권한이 없는 계정입니다.",
  NoDatabase: "데이터베이스가 연결되지 않았습니다. .env 의 MONGODB_URI 를 확인하세요.",
  Configuration: "로그인 설정에 문제가 있습니다. .env 의 AUTH_SECRET 을 확인하세요.",
};

const inputClass =
  "mt-2 block h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none transition focus:border-accent-focus focus:ring-2 focus:ring-accent-focus/20";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const urlError = useSearchParams().get("error");
  const message = state?.message ?? (urlError ? (errorMessages[urlError] ?? "로그인 중 문제가 발생했습니다.") : undefined);

  return (
    <form action={action} className="space-y-5" noValidate>
      {message && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {message}
        </p>
      )}
      <div>
        <label htmlFor="email" className="block text-sm font-semibold">
          이메일
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-semibold">
          비밀번호
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="h-12 w-full rounded-full bg-accent text-white transition hover:bg-accent-focus disabled:opacity-60"
      >
        {pending ? "로그인 중…" : "로그인"}
      </button>
    </form>
  );
}
