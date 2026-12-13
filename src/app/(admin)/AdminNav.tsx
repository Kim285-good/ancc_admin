"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 관리자 메뉴 (지금 보고 있는 메뉴를 표시) */
export function AdminNav({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-2 text-[15px] whitespace-nowrap ${active ? "bg-accent-soft font-semibold text-accent" : "text-ink-80 hover:bg-surface hover:text-ink"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
