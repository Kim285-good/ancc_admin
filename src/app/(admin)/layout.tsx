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
  { href: "/analytics", label: "방문 통계" },
  { href: "/settings", label: "설정" },
];

/** 로그인한 관리자만 볼 수 있는 영역의 공통 틀 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="relative border-b border-line bg-white md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
        <div className="px-5 py-5">
          <p className="text-xs font-semibold text-muted">열방교회</p>
          <p className="text-[21px] font-semibold">관리자</p>
        </div>
        {/* 현재 주소를 읽는 메뉴는 Suspense 안에 둡니다 (동적 경로 미리 렌더링 시 필요) */}
        <Suspense fallback={<div className="h-11 md:h-24" />}>
          <AdminNav items={navItems} />
        </Suspense>
        {/* 이름 · 로그아웃: 데스크톱은 왼쪽 맨 아래, 모바일은 위쪽 막대의 오른쪽 */}
        <div className="absolute top-5 right-5 text-sm md:static md:mt-auto md:border-t md:border-line md:px-5 md:py-4">
          <Suspense fallback={null}>
            <AdminAccount />
          </Suspense>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 권한 확인은 요청마다 쿠키·DB를 읽으므로 Suspense 안에서 실행합니다 */}
        <Suspense fallback={<div className="p-8 text-sm text-muted">불러오는 중…</div>}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </div>
    </div>
  );
}

async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <main className="flex-1 p-6 md:p-8">{children}</main>;
}

async function AdminAccount() {
  const admin = await requireAdmin();
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="truncate font-semibold">{admin.name}님</span>
      <form action={logout} className="shrink-0">
        <button type="submit" className="text-accent hover:underline">
          로그아웃
        </button>
      </form>
    </div>
  );
}
