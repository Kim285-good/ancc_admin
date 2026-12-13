import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logout } from "@/lib/auth/actions";
import { AdminNav } from "./AdminNav";

/** 메뉴는 기능이 추가될 때마다 여기에 늘려갑니다. */
const navItems = [
  { href: "/members", label: "회원" },
  { href: "/notices", label: "공지사항" },
  { href: "/albums", label: "사진첩" },
  { href: "/press", label: "언론보도" },
  { href: "/consultations", label: "상담 예약" },
  { href: "/settings", label: "설정" },
];

/** 로그인한 관리자만 볼 수 있는 영역의 공통 틀 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line bg-white md:w-56 md:shrink-0 md:border-r md:border-b-0">
        <div className="px-5 py-5">
          <p className="text-xs font-semibold text-muted">열방교회</p>
          <p className="text-[21px] font-semibold">관리자</p>
        </div>
        {/* 현재 주소를 읽는 메뉴는 Suspense 안에 둡니다 (동적 경로 미리 렌더링 시 필요) */}
        <Suspense fallback={<div className="h-11 md:h-24" />}>
          <AdminNav items={navItems} />
        </Suspense>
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
      <header className="sticky top-0 z-10 flex items-center justify-end gap-4 border-b border-black/5 bg-surface/80 px-6 py-3 text-sm backdrop-blur-xl backdrop-saturate-[1.8]">
        <span>{admin.name}님</span>
        <form action={logout}>
          <button type="submit" className="text-accent hover:underline">
            로그아웃
          </button>
        </form>
      </header>
      <main className="flex-1 p-6 md:p-8">{children}</main>
    </>
  );
}
