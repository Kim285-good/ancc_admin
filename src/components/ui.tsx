import type { ReactNode } from "react";

/** 관리자 화면 공통 스타일 */

export const inputClass =
  "mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none transition focus:border-accent-focus focus:ring-2 focus:ring-accent-focus/20";

/** DESIGN-apple.md: 기본 동작은 파란 pill, 보조는 테두리 pill */
export const buttonClass = {
  primary:
    "inline-flex h-11 items-center justify-center rounded-full bg-accent px-[22px] text-[15px] text-white hover:bg-accent-focus disabled:bg-faint disabled:opacity-60",
  secondary:
    "inline-flex h-11 items-center justify-center rounded-full border border-accent bg-white px-[22px] text-[15px] text-accent hover:bg-accent-soft disabled:opacity-60",
  danger:
    "inline-flex h-11 items-center justify-center rounded-full border border-red-300 bg-white px-[22px] text-[15px] text-red-700 hover:bg-red-50 disabled:opacity-60",
};

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-[28px] leading-[1.14] font-semibold md:text-[34px]">{title}</h1>
      {actions}
    </div>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-6">
      {title && <h2 className="mb-5 text-[21px] font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-700">
      {children}
    </p>
  );
}
