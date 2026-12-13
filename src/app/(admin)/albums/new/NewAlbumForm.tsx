"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { buttonClass, FieldError } from "@/components/ui";
import { createAlbum, prepareAlbum, type AlbumErrors, type UploadedPhoto } from "../actions";
import { AlbumFields, type AlbumValues } from "../AlbumForm";
import { rejectReason, uploadAll } from "../upload";

const MAX_PHOTOS = 200;

type Picked = { key: string; file: File; preview: string; uploaded?: UploadedPhoto; failed?: boolean };

/**
 * 사진첩 등록: 제목·날짜·설명·사진을 한 번에 받습니다.
 * 사진을 모두 올린 뒤에 사진첩을 저장하므로, 중간에 실패해도 빈 사진첩이 남지 않습니다.
 *
 * Next.js 는 떠난 화면을 숨긴 채 상태를 남겨 둡니다. 화면이 숨겨질 때마다 key 를 바꿔 새로 시작합니다.
 */
export function NewAlbumForm({ defaults }: { defaults: AlbumValues }) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((n) => n + 1), []);
  return <Fields key={visit} defaults={defaults} />;
}

function Fields({ defaults }: { defaults: AlbumValues }) {
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [errors, setErrors] = useState<AlbumErrors>({});
  const [photoError, setPhotoError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [registered, setRegistered] = useState<{ title: string; count: number } | null>(null);
  const albumId = useRef<string | null>(null); // 다시 시도해도 같은 사진첩(폴더)을 쓰도록 기억합니다
  const abort = useRef<AbortController | null>(null);
  const previews = useRef(new Set<string>());

  // 화면을 떠나면 올리던 것을 멈추고 미리보기를 정리합니다.
  useEffect(() => {
    const urls = previews.current;
    return () => {
      abort.current?.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  // 등록 중에 창을 닫으려 하면 브라우저가 한 번 물어봅니다.
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function pick(files: File[]) {
    const rejected = files.flatMap((f) => {
      const reason = rejectReason(f);
      return reason ? [`${f.name} (${reason})`] : [];
    });
    const ok = files.filter((f) => !rejectReason(f));
    const room = MAX_PHOTOS - photos.length;
    const added = ok.slice(0, room).map((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      return { key: preview, file, preview };
    });
    setPhotos([...photos, ...added]);
    setPhotoError(
      [
        rejected.length > 0 && `올릴 수 없는 사진: ${rejected.join(", ")}`,
        ok.length > room && `사진은 한 번에 ${MAX_PHOTOS}장까지 등록할 수 있습니다.`,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }

  function remove(photo: Picked) {
    URL.revokeObjectURL(photo.preview);
    previews.current.delete(photo.preview);
    setPhotos(photos.filter((p) => p !== photo));
    setPhotoError("");
  }

  async function register(values: AlbumValues, signal: AbortSignal) {
    const prepared = await prepareAlbum(values, albumId.current);
    if (signal.aborted) return;
    setErrors(prepared.errors ?? {});
    if (photos.length === 0) setPhotoError("사진을 골라 주세요.");
    if (prepared.message) setMessage(prepared.message);
    if (!prepared.ticket || photos.length === 0) return;
    albumId.current = prepared.id;

    // 이미 올라간 사진은 건너뛰고 나머지만 올립니다.
    const result = photos.map((p) => ({ ...p, failed: false }));
    const queue = result.filter((p) => !p.uploaded);
    let done = result.length - queue.length;
    setPhotos(result);
    setProgress({ done, total: result.length });
    await uploadAll(
      prepared.ticket,
      queue.map((p) => p.file),
      (i, uploaded) => {
        if (uploaded) queue[i].uploaded = uploaded;
        else queue[i].failed = true;
        done += 1;
        setProgress({ done, total: result.length });
      },
      signal,
    );
    if (signal.aborted) return;
    setPhotos([...result]);

    const failed = result.filter((p) => p.failed).length;
    if (failed > 0) {
      setPhotoError(`사진 ${failed}장을 올리지 못했습니다. 「등록하기」를 다시 누르거나, 표시된 사진을 빼 주세요.`);
      return;
    }

    const saved = await createAlbum(prepared.id, values, result.flatMap((p) => (p.uploaded ? [p.uploaded] : [])));
    if (signal.aborted) return;
    if (saved.error) setMessage(saved.error);
    else setRegistered({ title: values.title.trim(), count: result.length });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || registered) return;
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setMessage("");
    setPhotoError("");
    try {
      await register({ title: text("title"), date: text("date"), description: text("description") }, controller.signal);
    } catch (err) {
      console.error(err);
      if (!controller.signal.aborted) setMessage("등록하지 못했습니다. 다시 시도해 주세요.");
    }
    if (controller.signal.aborted) return;
    setBusy(false);
    setProgress(null);
  }

  return (
    <>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <AlbumFields values={defaults} errors={errors} />

          <div>
            <p className="text-sm font-semibold">사진{photos.length > 0 && ` ${photos.length}장`}</p>
            <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {photos.map((p, i) => (
                <li
                  key={p.key}
                  className={`relative aspect-square overflow-hidden rounded-xl bg-surface ${p.failed ? "ring-2 ring-red-600" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 아직 올리지 않은 내 컴퓨터의 사진 (못 여는 형식이면 파일 이름이 보입니다) */}
                  <img src={p.preview} alt={p.file.name} className="size-full object-cover text-xs text-muted" />
                  {i === 0 ? (
                    <span className="absolute bottom-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">대표</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPhotos([p, ...photos.filter((q) => q !== p)])}
                      aria-label={`${p.file.name} 대표로`}
                      className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold hover:bg-white"
                    >
                      대표로
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(p)}
                    aria-label={`${p.file.name} 빼기`}
                    className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-ink/80 text-white hover:bg-ink"
                  >
                    <span aria-hidden>×</span>
                  </button>
                </li>
              ))}
              <li>
                <label
                  className={`flex aspect-square cursor-pointer items-center justify-center rounded-xl border border-dashed text-sm text-accent focus-within:ring-2 focus-within:ring-accent-focus/40 hover:bg-surface ${photoError ? "border-red-600" : "border-faint"} ${busy ? "pointer-events-none opacity-60" : ""}`}
                >
                  사진 추가
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    aria-describedby={photoError ? "photos-error" : undefined}
                    onChange={(e) => {
                      const files = [...(e.target.files ?? [])];
                      e.target.value = "";
                      if (files.length > 0) pick(files);
                    }}
                  />
                </label>
              </li>
            </ul>
            <FieldError id="photos-error">{photoError}</FieldError>
          </div>

          {message && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
              {message}
            </p>
          )}

          <div className="flex items-center gap-4">
            <button type="submit" className={buttonClass.primary}>
              {busy ? "등록 중…" : "등록하기"}
            </button>
            {progress && (
              <p role="status" className="text-sm text-muted">
                사진 {progress.done} / {progress.total}장
              </p>
            )}
          </div>
        </fieldset>
      </form>
      {registered && <RegisteredDialog {...registered} />}
    </>
  );
}

/** 등록 완료 확인 창. 닫으면 사진첩 목록으로 갑니다. */
function RegisteredDialog({ title, count }: { title: string; count: number }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={() => router.push("/albums")}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-7 text-center text-ink backdrop:bg-black/40"
    >
      <h2 id={id} className="text-[21px] font-semibold">
        등록되었습니다
      </h2>
      <p className="mt-3 wrap-anywhere text-muted">
        {title} · 사진 {count}장
      </p>
      <button type="button" autoFocus onClick={() => ref.current?.close()} className={`${buttonClass.primary} mt-6 w-full`}>
        확인
      </button>
    </dialog>
  );
}
