import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { todayString } from "@/lib/albums";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createNotice } from "../actions";
import { NoticeForm } from "../NoticeForm";

export const metadata: Metadata = { title: "새 공지" };

export default async function NewNoticePage() {
  await requireAdmin();

  return (
    <>
      <Link href="/notices" className="text-sm text-muted hover:text-ink">
        ← 공지사항
      </Link>
      <div className="mt-4">
        <PageHeader title="새 공지" />
      </div>
      <div className="mt-6 max-w-3xl">
        <Card>
          <NoticeForm action={createNotice} defaults={{ title: "", content: "", date: todayString(), pinned: false }} submitLabel="등록하기" />
        </Card>
      </div>
    </>
  );
}
