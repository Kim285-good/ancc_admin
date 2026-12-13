import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { todayString } from "@/lib/albums";
import { requireAdmin } from "@/lib/auth/require-admin";
import { NewAlbumForm } from "./NewAlbumForm";

export const metadata: Metadata = { title: "사진첩 등록" };

export default async function NewAlbumPage() {
  await requireAdmin();

  return (
    <>
      <Link href="/albums" className="text-sm text-muted hover:text-ink">
        ← 사진첩
      </Link>
      <div className="mt-4">
        <PageHeader title="사진첩 등록" />
      </div>
      <div className="mt-6 max-w-2xl">
        <Card>
          <NewAlbumForm defaults={{ title: "", date: todayString(), description: "" }} />
        </Card>
      </div>
    </>
  );
}
