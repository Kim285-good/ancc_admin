"use client";

import { useActionState } from "react";
import { buttonClass, FieldError, inputClass } from "@/components/ui";
import type { AlbumFormState } from "./actions";

type Values = { title: string; date: string; description: string };

/** 사진첩 제목·날짜·설명 입력 (새로 만들기 / 수정 공용) */
export function AlbumForm({
  action,
  defaults,
  submitLabel,
}: {
  action: (prev: AlbumFormState, form: FormData) => Promise<AlbumFormState>;
  defaults: Values;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors = state?.errors ?? {};
  const border = (err?: string) => (err ? "border-red-600" : "border-line");

  return (
    // key: 저장 후 서버가 돌려준 값으로 입력칸을 다시 채웁니다
    <form key={JSON.stringify(values)} action={formAction} className="space-y-5" noValidate>
      {state?.message && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.message}
        </p>
      )}
      <div>
        <label htmlFor="title" className="block text-sm font-semibold">
          제목
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={100}
          defaultValue={values.title}
          placeholder="예) 추수감사주일"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "title-error" : undefined}
          className={`${inputClass} ${border(errors.title)}`}
        />
        <FieldError id="title-error">{errors.title}</FieldError>
      </div>
      <div>
        <label htmlFor="date" className="block text-sm font-semibold">
          날짜
        </label>
        <input
          id="date"
          name="date"
          type="date"
          required
          defaultValue={values.date}
          aria-invalid={errors.date ? true : undefined}
          aria-describedby={errors.date ? "date-error" : undefined}
          className={`${inputClass} ${border(errors.date)} max-w-xs`}
        />
        <FieldError id="date-error">{errors.date}</FieldError>
      </div>
      <div>
        <label htmlFor="description" className="block text-sm font-semibold">
          설명 <span className="font-normal text-muted">(선택)</span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={300}
          defaultValue={values.description}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? "description-error" : undefined}
          className={`${inputClass} ${border(errors.description)}`}
        />
        <FieldError id="description-error">{errors.description}</FieldError>
      </div>
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "저장 중…" : submitLabel}
      </button>
    </form>
  );
}
