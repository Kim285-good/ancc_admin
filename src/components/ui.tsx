import type { ReactNode } from "react";

/** 관리자 화면 공통 스타일 */

export const inputClass =
  "mt-2 block w-full rounded-xl border bg-white px-4 py-3 text-base outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/10";

export const buttonClass = {
  primary: "inline-flex h-11 items-center justify-center rounded-xl bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink/90 disabled:opacity-60",
  secondary: "inline-flex h-11 items-center justify-center rounded-xl border border-line bg-white px-5 text-sm font-semibold transition hover:bg-surface disabled:opacity-60",
  danger: "inline-flex h-11 items-center justify-center rounded-xl border border-red-200 bg-white px-5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60",
};

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {actions}
    </div>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-6">
      {title && <h2 className="mb-5 text-lg font-semibold">{title}</h2>}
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
