"use client";

import { useTransition } from "react";
import { deletePhoto, makeCover } from "../actions";

/** 사진 목록. 첫 번째 사진이 홈페이지 사진첩 목록의 대표 사진이 됩니다. */
export function PhotoGrid({ albumId, photos }: { albumId: string; photos: { src: string; thumb: string }[] }) {
  const [pending, startTransition] = useTransition();

  if (photos.length === 0) {
    return <p className="rounded-xl bg-surface p-8 text-center text-sm text-muted">아직 사진이 없습니다.</p>;
  }

  return (
    <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
      {photos.map((p, i) => (
        <li key={p.src} className="group relative aspect-square overflow-hidden rounded-xl bg-surface">
          <a href={p.src} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary 썸네일 */}
            <img src={p.thumb} alt={`사진 ${i + 1}`} loading="lazy" className="size-full object-cover" />
          </a>
          {i === 0 && (
            <span className="absolute top-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">대표</span>
          )}
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 p-2 opacity-100 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            {i > 0 && (
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(() => makeCover(albumId, p.src))}
                className="rounded-lg bg-white/90 px-2 py-1 text-xs font-semibold hover:bg-white"
              >
                대표로
              </button>
            )}
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!confirm("이 사진을 삭제할까요? 되돌릴 수 없습니다.")) return;
                startTransition(() => deletePhoto(albumId, p.src));
              }}
              className="rounded-lg bg-white/90 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-white"
            >
              삭제
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
