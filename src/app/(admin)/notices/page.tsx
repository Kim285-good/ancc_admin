import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { listNotices } from "@/lib/notices";
import { toPlainText } from "@/lib/rich-text";

export const metadata: Metadata = { title: "공지사항" };

export default async function NoticesPage() {
  await requireAdmin();
  const notices = await listNotices();

  return (
    <>
      <PageHeader
        title="공지사항"
        actions={
          <Link href="/notices/new" className={buttonClass.primary}>
            새 공지
          </Link>
        }
      />

      {notices.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-line bg-white p-10 text-center text-muted">
          아직 공지가 없습니다. 「새 공지」를 눌러 작성해 보세요.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {notices.map((n) => (
            <li key={n.id}>
              <Link href={`/notices/${n.id}`} className="flex items-center gap-4 p-4 hover:bg-surface">
                <span className={`w-10 shrink-0 text-center text-xs font-semibold ${n.pinned ? "text-accent" : "text-muted"}`}>
                  {n.pinned ? "중요" : "공지"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{n.title}</p>
                  <p className="truncate text-sm text-muted">{(n.format === "html" ? toPlainText(n.content) : n.content).split("\n")[0]}</p>
                </div>
                <span className="shrink-0 text-sm text-muted tabular-nums">{n.date.replaceAll("-", ".")}</span>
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
