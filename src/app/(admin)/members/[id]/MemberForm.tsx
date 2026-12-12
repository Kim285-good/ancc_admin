"use client";

import { useActionState } from "react";
import { buttonClass, FieldError, inputClass } from "@/components/ui";
import type { MemberValues } from "@/lib/member-validation";
import { GENDER_LABELS, MOKJANGS, POSITIONS } from "@/lib/members-shared";
import type { MemberFormState } from "../actions";

/** 회원 정보 수정 폼 */
export function MemberForm({
  action: save,
  defaults,
}: {
  action: (prev: MemberFormState, form: FormData) => Promise<MemberFormState>;
  defaults: MemberValues;
}) {
  const [state, action, pending] = useActionState(save, undefined);
  const values = state?.values ?? defaults;
  const errors = state?.errors ?? {};

  const field = (name: keyof MemberValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, className = "") => (
    <div className={className}>
      <label htmlFor={`m-${name}`} className="block text-xs font-semibold text-muted">
        {label}
      </label>
      <input
        id={`m-${name}`}
        name={name}
        defaultValue={values[name]}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `m-${name}-error` : undefined}
        className={`${inputClass} h-11 py-0 ${errors[name] ? "border-red-600" : "border-line"}`}
        {...props}
      />
      <FieldError id={`m-${name}-error`}>{errors[name]}</FieldError>
    </div>
  );

  const select = (name: "gender" | "position" | "mokjang", label: string, options: { value: string; label: string }[]) => (
    <div>
      <label htmlFor={`m-${name}`} className="block text-xs font-semibold text-muted">
        {label}
      </label>
      <select
        id={`m-${name}`}
        name={name}
        defaultValue={values[name]}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `m-${name}-error` : undefined}
        className={`${inputClass} h-11 py-0 ${errors[name] ? "border-red-600" : "border-line"}`}
      >
        <option value="">선택</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <FieldError id={`m-${name}-error`}>{errors[name]}</FieldError>
    </div>
  );

  return (
    // key: 저장 후 서버가 정리한 값(예: 연락처 하이픈)으로 입력칸을 다시 채웁니다
    <form key={JSON.stringify(values)} action={action} noValidate className="space-y-5">
      {state?.message && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${state.saved ? "bg-accent-soft text-accent" : "bg-red-50 text-red-800"}`}>
          {state.message}
        </p>
      )}
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {field("name", "이름", { maxLength: 30, autoComplete: "off" })}
        {select("position", "직분", POSITIONS.map((p) => ({ value: p, label: p })))}
        {select("mokjang", "소속 목장", MOKJANGS.map((p) => ({ value: p, label: p })))}
        {select("gender", "성별", Object.entries(GENDER_LABELS).map(([value, label]) => ({ value, label })))}
        {field("birthDate", "생년월일", { type: "date" })}
        {field("phone", "연락처", { type: "tel", placeholder: "010-1234-5678", autoComplete: "off" })}
        {field("email", "이메일", { type: "email", autoComplete: "off" })}
      </div>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[8rem_1fr]">
        {field("zonecode", "우편번호", { inputMode: "numeric", maxLength: 5, autoComplete: "off" })}
        {field("address", "주소", { maxLength: 200, autoComplete: "off" })}
        {field("addressDetail", "세부 주소", { maxLength: 100, autoComplete: "off" }, "sm:col-span-2")}
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "저장 중…" : "저장"}
        </button>
        {state?.saved && !pending && <span className="text-sm text-accent">저장됨</span>}
      </div>
    </form>
  );
}
