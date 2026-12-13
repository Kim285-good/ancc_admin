"use client";

import { useActionState, useLayoutEffect, useState, useTransition, type ChangeEvent } from "react";
import { buttonClass, FieldError, inputClass } from "@/components/ui";
import { fitClass, PRESS_FITS, type PressFit, type PressFormState, type PressValues } from "@/lib/press-shared";
import { getPressUploadTicket, loadArticle } from "./actions";

/** Cloudinary 무료 요금제의 이미지 한 장 최대 크기 */
const MAX_BYTES = 10 * 1024 * 1024;

type Props = {
  action: (prev: PressFormState, form: FormData) => Promise<PressFormState>;
  defaults: PressValues;
  submitLabel: string;
  siteUrl?: string;
  canLoad?: boolean;
};

/**
 * 기사 등록 / 수정 공용. canLoad: 주소로 기사 정보를 불러오는 버튼 (등록할 때만)
 *
 * Next.js 는 떠난 화면을 숨긴 채 상태를 남겨 둡니다. 다시 열었을 때 방금 등록한 기사가
 * 그대로 채워져 있지 않도록, 화면이 숨겨질 때마다 key 를 바꿔 입력칸을 새로 시작합니다.
 */
export function PressForm(props: Props) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((n) => n + 1), []);
  return <Fields key={visit} {...props} />;
}

function Fields({ action, defaults, submitLabel, siteUrl, canLoad }: Props) {
  const [values, setValues] = useState(defaults);
  const [state, formAction, pending] = useActionState(async (prev: PressFormState, form: FormData) => {
    const next = await action(prev, form);
    if (next) setValues(next.values); // 서버가 정리한 값(주소, 옮긴 사진)으로 맞춥니다
    return next;
  }, undefined);
  const [loading, startLoading] = useTransition();
  const [uploading, startUploading] = useTransition();
  const [loadError, setLoadError] = useState("");
  const [photoError, setPhotoError] = useState("");

  const errors = state?.errors ?? {};
  const busy = pending || loading || uploading;
  const border = (err?: string) => (err ? "border-red-600" : "border-line");
  const set = (patch: Partial<PressValues>) => setValues((v) => ({ ...v, ...patch }));

  function load() {
    setLoadError("");
    startLoading(async () => {
      const result = await loadArticle(values.url);
      if ("error" in result) setLoadError(result.error);
      else {
        setPhotoError("");
        set({ ...result.article, photoPublicId: "" });
      }
    });
  }

  function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError("");
    if (file.size > MAX_BYTES) return setPhotoError("10MB 이하의 사진을 골라 주세요.");
    startUploading(async () => {
      const ticket = await getPressUploadTicket();
      if ("error" in ticket) return setPhotoError(ticket.error);
      try {
        const body = new FormData();
        for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
        body.append("file", file);
        const res = await fetch(ticket.url, { method: "POST", body });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? res.statusText);
        set({ photo: json.secure_url, photoPublicId: json.public_id });
      } catch (err) {
        console.error(err);
        setPhotoError("사진을 올리지 못했습니다. 다시 시도해 주세요.");
      }
    });
  }

  const field = (name: "title" | "source" | "date") => ({
    id: name,
    name,
    value: values[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set({ [name]: e.target.value }),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const urlError = loadError || errors.url;
  const photoMessage = photoError || errors.photo;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state?.message && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.message}
        </p>
      )}

      <div>
        <label htmlFor="url" className="block text-sm font-semibold">
          기사 링크
        </label>
        <div className="mt-2 flex items-center gap-3">
          <input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            value={values.url}
            onChange={(e) => set({ url: e.target.value })}
            onKeyDown={(e) => {
              // 링크 칸에서 Enter 는 저장이 아니라 불러오기
              if (canLoad && e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!busy) load();
              }
            }}
            placeholder="https://"
            aria-invalid={urlError ? true : undefined}
            aria-describedby={urlError ? "url-error" : undefined}
            className={`${inputClass} ${border(urlError)} mt-0! min-w-0 flex-1`}
          />
          {canLoad && (
            <button type="button" onClick={load} disabled={busy || !values.url.trim()} className={`${buttonClass.secondary} shrink-0`}>
              {loading ? "불러오는 중…" : "불러오기"}
            </button>
          )}
        </div>
        <FieldError id="url-error">{urlError}</FieldError>
      </div>

      <div>
        <label htmlFor="title" className="block text-sm font-semibold">
          제목
        </label>
        <input {...field("title")} maxLength={200} className={`${inputClass} ${border(errors.title)}`} />
        <FieldError id="title-error">{errors.title}</FieldError>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="source" className="block text-sm font-semibold">
            신문사
          </label>
          <input {...field("source")} maxLength={50} className={`${inputClass} ${border(errors.source)}`} />
          <FieldError id="source-error">{errors.source}</FieldError>
        </div>
        <div>
          <label htmlFor="date" className="block text-sm font-semibold">
            날짜
          </label>
          <input {...field("date")} type="date" className={`${inputClass} ${border(errors.date)}`} />
          <FieldError id="date-error">{errors.date}</FieldError>
        </div>
      </div>

      <div>
        <p className="block text-sm font-semibold">사진</p>
        <input type="hidden" name="photo" value={values.photo} />
        <input type="hidden" name="photoPublicId" value={values.photoPublicId} />
        <div className="mt-2 flex flex-wrap items-start gap-5">
          <div className="relative aspect-3/2 w-full max-w-72 overflow-hidden rounded-xl border border-line bg-surface">
            {values.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- 신문사 주소의 사진도 미리 보여줘야 해서 next/image 를 쓰지 않습니다
              <img src={photoSrc(values.photo, siteUrl)} alt="" referrerPolicy="no-referrer" className={`size-full ${fitClass[values.fit]}`} />
            ) : (
              <p className="flex size-full items-center justify-center text-sm text-muted">사진 없음</p>
            )}
          </div>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className={`${buttonClass.secondary} cursor-pointer focus-within:ring-2 focus-within:ring-accent-focus/40 ${busy ? "pointer-events-none opacity-60" : ""}`}>
                {uploading ? "올리는 중…" : "사진 올리기"}
                <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={upload} />
              </label>
              {values.photo && (
                <button type="button" disabled={busy} onClick={() => set({ photo: "", photoPublicId: "" })} className="text-sm text-muted hover:text-ink">
                  사진 빼기
                </button>
              )}
            </div>
            <select
              name="fit"
              aria-label="사진 맞춤"
              value={values.fit}
              onChange={(e) => set({ fit: e.target.value as PressFit })}
              className="rounded-xl border border-line bg-white px-3 py-2 text-sm"
            >
              {PRESS_FITS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <FieldError id="photo-error">{photoMessage}</FieldError>
      </div>

      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" name="featured" checked={values.featured} onChange={(e) => set({ featured: e.target.checked })} className="size-4 accent-[var(--color-accent)]" />
        <span>
          <b className="font-semibold">메인 화면에 보이기</b>
          <span className="ml-1 text-muted">(최신 3건까지)</span>
        </span>
      </label>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={busy} className={buttonClass.primary}>
          {pending ? "저장 중…" : submitLabel}
        </button>
        {state?.saved && !pending && <span className="text-sm text-accent">저장됨 · 홈페이지에 반영되었습니다</span>}
      </div>
    </form>
  );
}

/** 처음 옮긴 기사의 사진("/press/…")은 홈페이지에 있습니다. */
function photoSrc(photo: string, siteUrl?: string) {
  return photo.startsWith("/") && siteUrl ? new URL(photo, siteUrl).toString() : photo;
}
