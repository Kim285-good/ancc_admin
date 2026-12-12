"use client";

import { useId, useRef, useState, useTransition } from "react";
import { buttonClass, inputClass } from "@/components/ui";
import { deleteMember, setRole } from "../actions";

/** 관리자 지정 / 해제 */
export function RoleButton({ id, name, isAdmin, isSelf }: { id: string; name: string; isAdmin: boolean; isSelf: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (isSelf) return <p className="text-sm text-muted">본인 권한은 변경 불가</p>;

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        className={isAdmin ? buttonClass.secondary : buttonClass.primary}
        onClick={() => {
          const msg = isAdmin ? `${name}님의 관리자 권한을 해제할까요?` : `${name}님을 관리자로 지정할까요?\n관리자 페이지의 모든 기능을 쓸 수 있게 됩니다.`;
          if (!confirm(msg)) return;
          setError(null);
          startTransition(async () => {
            const r = await setRole(id, isAdmin ? "member" : "admin");
            if (r.error) setError(r.error);
          });
        }}
      >
        {pending ? "변경 중…" : isAdmin ? "관리자 해제" : "관리자로 지정"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** 탈퇴 처리: 확인 창에서 '탈퇴'를 입력해야 진행됩니다. */
export function DeleteMemberButton({ id, name, isSelf }: { id: string; name: string; isSelf: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (isSelf) return <p className="text-sm text-muted">본인은 탈퇴 처리 불가</p>;

  const close = () => {
    dialogRef.current?.close();
    setText("");
    setError(null);
  };

  return (
    <>
      <button type="button" className={buttonClass.danger} onClick={() => dialogRef.current?.showModal()}>
        탈퇴 처리
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={close}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-0 backdrop:bg-black/40"
      >
        <form
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            startTransition(async () => {
              const r = await deleteMember(id, text);
              if (r?.error) setError(r.error);
            });
          }}
        >
          <h2 id={titleId} className="text-lg font-semibold">
            {name}님 탈퇴 처리
          </h2>
          <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-muted">
            <li>회원 정보 · 증명사진 즉시 삭제</li>
            <li>홈페이지에서 자동 로그아웃 (1분 이내)</li>
            <li>되돌릴 수 없음</li>
          </ul>
          <label htmlFor={`${titleId}-confirm`} className="mt-5 block text-sm font-semibold">
            확인 문구 「탈퇴」 입력
          </label>
          <input
            id={`${titleId}-confirm`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
            placeholder="탈퇴"
            className={`${inputClass} h-11 border-line py-0`}
          />
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass.secondary}>
              취소
            </button>
            <button type="submit" disabled={pending || text.trim() !== "탈퇴"} className="inline-flex h-11 items-center justify-center rounded-full bg-red-600 px-5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50">
              {pending ? "처리 중…" : "탈퇴 처리"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
