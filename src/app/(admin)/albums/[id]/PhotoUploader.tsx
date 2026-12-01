"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui";
import { addPhotos, getUploadTicket, type UploadedPhoto } from "../actions";

/** Cloudinary 무료 요금제의 이미지 한 장 최대 크기 */
const MAX_BYTES = 10 * 1024 * 1024;
/** 동시에 올리는 장수 */
const CONCURRENCY = 3;

type Progress = { done: number; total: number; failed: string[] };

/** 사진 여러 장을 골라 브라우저에서 Cloudinary 로 바로 올린 뒤 사진첩에 등록합니다. */
export function PhotoUploader({ albumId }: { albumId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const uploading = progress !== null && progress.done < progress.total;

  async function upload(fileList: FileList) {
    setMessage(null);
    const files = [...fileList];
    const tooBig = files.filter((f) => f.size > MAX_BYTES).map((f) => `${f.name} (10MB 초과)`);
    const notImage = files.filter((f) => f.type && !f.type.startsWith("image/")).map((f) => `${f.name} (이미지 아님)`);
    const queue = files.filter((f) => f.size <= MAX_BYTES && (!f.type || f.type.startsWith("image/")));
    if (queue.length === 0) {
      setProgress({ done: 0, total: 0, failed: [...tooBig, ...notImage] });
      return;
    }

    const result = await getUploadTicket(albumId);
    if ("error" in result) {
      setMessage(result.error);
      return;
    }
    const ticket = result;

    const failed = [...tooBig, ...notImage];
    const uploaded: (UploadedPhoto | undefined)[] = []; // 고른 순서를 지키도록 자리(index)에 넣습니다
    let done = 0;
    setProgress({ done, total: queue.length, failed });

    async function uploadOne(file: File, index: number) {
      const body = new FormData();
      for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
      body.append("file", file);
      try {
        const res = await fetch(ticket.url, { method: "POST", body });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? res.statusText);
        uploaded[index] = { url: json.secure_url, publicId: json.public_id, width: json.width, height: json.height };
      } catch (err) {
        console.error(err);
        failed.push(file.name);
      }
      done += 1;
      setProgress({ done, total: queue.length, failed: [...failed] });
    }

    // 몇 장씩 나눠 동시에 올립니다.
    let next = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      while (next < queue.length) {
        const index = next++;
        await uploadOne(queue[index], index);
      }
    });
    await Promise.all(workers);

    const succeeded = uploaded.filter((u): u is UploadedPhoto => Boolean(u));
    if (succeeded.length > 0) {
      const saved = await addPhotos(albumId, succeeded);
      if (saved.error) setMessage(saved.error);
      router.refresh();
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="rounded-xl border border-dashed border-line p-5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        id="photo-input"
        disabled={uploading}
        onChange={(e) => e.target.files?.length && upload(e.target.files)}
      />
      <div className="flex flex-wrap items-center gap-4">
        <label htmlFor="photo-input" className={`${buttonClass.primary} cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          {uploading ? "올리는 중…" : "사진 올리기"}
        </label>
        <p className="text-sm text-muted">여러 장을 한 번에 고를 수 있습니다. 한 장에 10MB 까지.</p>
      </div>

      {progress && progress.total > 0 && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
            <div className="h-full bg-accent transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted" aria-live="polite">
            {progress.done} / {progress.total}장 {uploading ? "올리는 중" : "완료"}
          </p>
        </div>
      )}
      {progress && progress.failed.length > 0 && !uploading && (
        <div role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          <p className="font-semibold">올리지 못한 사진 {progress.failed.length}장</p>
          <ul className="mt-1 list-inside list-disc">
            {progress.failed.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      )}
      {message && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {message}
        </p>
      )}
    </div>
  );
}
