"use client";

import { useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { deleteAlbum } from "../actions";

export function DeleteAlbumButton({ albumId, title }: { albumId: string; title: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className={buttonClass.danger}
      onClick={() => {
        if (!confirm(`「${title}」 사진첩을 삭제할까요?\n사진도 모두 삭제되며 되돌릴 수 없습니다.`)) return;
        startTransition(() => deleteAlbum(albumId));
      }}
    >
      {pending ? "삭제 중…" : "사진첩 삭제"}
    </button>
  );
}
