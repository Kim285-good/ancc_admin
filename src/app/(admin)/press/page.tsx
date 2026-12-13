import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { listPress } from "@/lib/press";

export const metadata: Metadata = { title: "언론보도" };

export default async function PressPage() {
  await requireAdmin();
  const articles = await listPress();
  // 홈페이지와 같은 규칙: "메인 화면에 보이기"를 켠 기사 중 최신 3건
  const onHome = new Set(articles.filter((a) => a.featured).slice(0, 3).map((a) => a.id));

  return (
    <>
      <PageHeader
        title="언론보도"
        actions={
          <Link href="/press/new" className={buttonClass.primary}>
            기사 등록
          </Link>
        }
      />

      {articles.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-line bg-white p-10 text-center text-muted">등록된 기사가 없습니다.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/press/${a.id}`} className="flex items-center gap-4 p-4 hover:bg-surface">
                <span className="w-10 shrink-0 text-center text-xs font-semibold text-accent">{onHome.has(a.id) && "메인"}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a.title}</p>
                  <p className="truncate text-sm text-muted">{a.source}</p>
                </div>
                <span className="shrink-0 text-sm text-muted tabular-nums">{a.date.replaceAll("-", ".")}</span>
                <span aria-hidden className="text-muted">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
