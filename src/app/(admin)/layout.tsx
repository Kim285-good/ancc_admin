import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logout } from "@/lib/auth/actions";

/** 메뉴는 기능이 추가될 때마다 여기에 늘려갑니다. */
const navItems = [
  { href: "/members", label: "회원" },
  { href: "/albums", label: "사진첩" },
];

/** 로그인한 관리자만 볼 수 있는 영역의 공통 틀 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line bg-white md:w-56 md:shrink-0 md:border-r md:border-b-0">
        <div className="px-5 py-5">
          <p className="text-xs font-semibold text-accent">열방교회</p>
          <p className="text-lg font-bold tracking-tight">관리자</p>
        </div>
        <nav className="flex gap-1 px-3 pb-3 md:flex-col">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface">
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="flex flex-1 flex-col">
        {/* 권한 확인은 요청마다 쿠키·DB를 읽으므로 Suspense 안에서 실행합니다 */}
        <Suspense fallback={<div className="p-8 text-sm text-muted">불러오는 중…</div>}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </div>
    </div>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <header className="flex items-center justify-end gap-4 border-b border-line bg-white px-6 py-3 text-sm">
        <span>{admin.name}님</span>
        <form action={logout}>
          <button type="submit" className="text-muted hover:text-ink">
            로그아웃
          </button>
        </form>
      </header>
      <main className="flex-1 p-6 md:p-8">{children}</main>
    </>
  );
}
