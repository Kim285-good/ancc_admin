import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getPress } from "@/lib/press";
import { updatePress } from "../actions";
import { PressForm } from "../PressForm";
import { DeletePressButton } from "./DeletePressButton";

export const metadata: Metadata = { title: "기사 수정" };

export default async function PressEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const article = await getPress(id);
  if (!article) notFound();
  const { id: articleId, ...values } = article;

  return (
    <>
      <Link href="/press" className="text-sm text-muted hover:text-ink">
        ← 언론보도
      </Link>
      <div className="mt-4">
        <PageHeader
          title="기사 수정"
          actions={
            <a href={article.url} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
              기사 원문 보기 ↗
            </a>
          }
        />
      </div>
      <div className="mt-6 max-w-3xl space-y-6">
        <Card>
          <PressForm action={updatePress.bind(null, articleId)} defaults={values} submitLabel="저장" siteUrl={process.env.SITE_URL} />
        </Card>
        <Card title="삭제">
          <p className="mb-4 text-sm text-muted">홈페이지에서도 바로 사라지며 되돌릴 수 없습니다.</p>
          <DeletePressButton id={articleId} title={article.title} />
        </Card>
      </div>
    </>
  );
}
