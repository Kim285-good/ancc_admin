"use client";

import { useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { deletePress } from "../actions";

export function DeletePressButton({ id, title }: { id: string; title: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={buttonClass.danger}
      onClick={() => {
        if (!confirm(`「${title}」 기사를 삭제할까요?\n되돌릴 수 없습니다.`)) return;
        startTransition(() => deletePress(id));
      }}
    >
      {pending ? "삭제 중…" : "기사 삭제"}
    </button>
  );
}
