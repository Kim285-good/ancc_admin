import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createPress } from "../actions";
import { PressForm } from "../PressForm";

export const metadata: Metadata = { title: "기사 등록" };

export default async function NewPressPage() {
  await requireAdmin();

  return (
    <>
      <Link href="/press" className="text-sm text-muted hover:text-ink">
        ← 언론보도
      </Link>
      <div className="mt-4">
        <PageHeader title="기사 등록" />
      </div>
      <div className="mt-6 max-w-3xl">
        <Card>
          <PressForm
            action={createPress}
            defaults={{ url: "", title: "", source: "", date: "", photo: "", photoPublicId: "", fit: "cover", featured: false }}
            submitLabel="등록하기"
            siteUrl={process.env.SITE_URL}
            canLoad
          />
        </Card>
      </div>
    </>
  );
}
