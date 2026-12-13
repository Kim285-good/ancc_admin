"use client";

import { useActionState } from "react";
import { buttonClass, FieldError, inputClass } from "@/components/ui";
import type { NoticeFormState } from "./actions";
import { RichTextEditor } from "./RichTextEditor";

type Values = { title: string; content: string; date: string; pinned: boolean };

/** 공지 제목·날짜·내용·중요 표시 (새로 쓰기 / 수정 공용) */
export function NoticeForm({
  action,
  defaults,
  submitLabel,
}: {
  action: (prev: NoticeFormState, form: FormData) => Promise<NoticeFormState>;
  defaults: Values;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const values = state?.values ?? defaults;
  const errors = state?.errors ?? {};
  const border = (err?: string) => (err ? "border-red-600" : "border-line");

  return (
    // key: 저장 후 서버가 정리한 값으로 입력칸을 다시 채웁니다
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
          placeholder="예) 성탄 감사예배 안내"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "title-error" : undefined}
          className={`${inputClass} ${border(errors.title)}`}
        />
        <FieldError id="title-error">{errors.title}</FieldError>
      </div>
      <div className="flex flex-wrap items-end gap-6">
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
        <label className="flex items-center gap-2.5 pb-3 text-sm">
          <input type="checkbox" name="pinned" defaultChecked={values.pinned} className="size-4 accent-[var(--color-accent)]" />
          <span>
            <b className="font-semibold">중요 공지</b>
            <span className="ml-1 text-muted">(목록 맨 위에 고정)</span>
          </span>
        </label>
      </div>
      <div>
        <p className="block text-sm font-semibold">
          내용
        </p>
        <p className="mt-1 text-sm text-muted">글꼴·크기·색·정렬을 바꾸거나 사진을 넣을 수 있습니다. 홈페이지에 보이는 모습 그대로 저장됩니다.</p>
        <RichTextEditor name="content" defaultValue={values.content} invalid={!!errors.content} describedBy={errors.content ? "content-error" : undefined} />
        <FieldError id="content-error">{errors.content}</FieldError>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "저장 중…" : submitLabel}
        </button>
        {state?.saved && !pending && <span className="text-sm text-accent">저장됨 · 홈페이지에 반영되었습니다</span>}
      </div>
    </form>
  );
}
