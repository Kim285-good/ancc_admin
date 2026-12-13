import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getNotice } from "@/lib/notices";
import { textToHtml } from "@/lib/rich-text";
import { updateNotice } from "../actions";
import { NoticeForm } from "../NoticeForm";
import { DeleteNoticeButton } from "./DeleteNoticeButton";

export const metadata: Metadata = { title: "공지 수정" };

export default async function NoticeEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const notice = await getNotice(id);
  if (!notice) notFound();

  const siteUrl = process.env.SITE_URL;

  return (
    <>
      <Link href="/notices" className="text-sm text-muted hover:text-ink">
        ← 공지사항
      </Link>
      <div className="mt-4">
        <PageHeader
          title="공지 수정"
          actions={
            siteUrl && (
              <a href={new URL(`/news/${notice.id}`, siteUrl).toString()} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
                홈페이지에서 보기 ↗
              </a>
            )
          }
        />
      </div>
      <div className="mt-6 max-w-3xl space-y-6">
        <Card>
          <NoticeForm
            action={updateNotice.bind(null, notice.id)}
            defaults={{
              title: notice.title,
              // 예전 일반 글은 편집기에서 열 수 있도록 문단 HTML 로 바꿔서 보여줍니다.
              content: notice.format === "html" ? notice.content : textToHtml(notice.content),
              date: notice.date,
              pinned: notice.pinned,
            }}
            submitLabel="저장"
          />
        </Card>
        <Card title="삭제">
          <p className="mb-4 text-sm text-muted">홈페이지에서도 바로 사라지며 되돌릴 수 없습니다.</p>
          <DeleteNoticeButton id={notice.id} title={notice.title} />
        </Card>
      </div>
    </>
  );
}
