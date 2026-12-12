"use client";

import { useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { deleteNotice } from "../actions";

export function DeleteNoticeButton({ id, title }: { id: string; title: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={buttonClass.danger}
      onClick={() => {
        if (!confirm(`「${title}」 공지를 삭제할까요?\n되돌릴 수 없습니다.`)) return;
        startTransition(() => deleteNotice(id));
      }}
    >
      {pending ? "삭제 중…" : "공지 삭제"}
    </button>
  );
}
