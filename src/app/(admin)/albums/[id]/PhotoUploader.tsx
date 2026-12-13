"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { buttonClass } from "@/components/ui";
import { addPhotos, getUploadTicket, type UploadedPhoto } from "../actions";
import { rejectReason, uploadAll } from "../upload";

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
    const failed = files.flatMap((f) => {
      const reason = rejectReason(f);
      return reason ? [`${f.name} (${reason})`] : [];
    });
    const queue = files.filter((f) => !rejectReason(f));
    if (queue.length === 0) {
      setProgress({ done: 0, total: 0, failed });
      return;
    }

    const result = await getUploadTicket(albumId);
    if ("error" in result) {
      setMessage(result.error);
      return;
    }

    const uploaded: (UploadedPhoto | undefined)[] = []; // 고른 순서를 지키도록 자리(index)에 넣습니다
    let done = 0;
    setProgress({ done, total: queue.length, failed });

    await uploadAll(result, queue, (index, photo) => {
      if (photo) uploaded[index] = photo;
      else failed.push(queue[index].name);
      done += 1;
      setProgress({ done, total: queue.length, failed: [...failed] });
    });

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
