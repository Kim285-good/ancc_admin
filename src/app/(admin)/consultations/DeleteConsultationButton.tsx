"use client";

import { useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { removeConsultation } from "./actions";

export function DeleteConsultationButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={buttonClass.danger}
      onClick={() => {
        if (!confirm(`${name}님의 상담 신청을 삭제할까요?\n되돌릴 수 없습니다.`)) return;
        startTransition(() => removeConsultation(id));
      }}
    >
      {pending ? "삭제 중…" : "삭제"}
    </button>
  );
}
