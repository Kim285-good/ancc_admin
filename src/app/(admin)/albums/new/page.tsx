import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { todayString } from "@/lib/albums";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAlbum } from "../actions";
import { AlbumForm } from "../AlbumForm";

export const metadata: Metadata = { title: "새 사진첩" };

export default async function NewAlbumPage() {
  await requireAdmin();

  return (
    <>
      <Link href="/albums" className="text-sm text-muted hover:text-ink">
        ← 사진첩
      </Link>
      <div className="mt-4">
        <PageHeader title="새 사진첩" />
      </div>
      <div className="mt-6 max-w-2xl">
        <Card>
          <p className="mb-5 text-sm text-muted">사진첩을 만든 뒤 다음 화면에서 사진을 올릴 수 있습니다.</p>
          <AlbumForm action={createAlbum} defaults={{ title: "", date: todayString(), description: "" }} submitLabel="만들기" />
        </Card>
      </div>
    </>
  );
}
