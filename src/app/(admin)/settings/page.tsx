import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getSermonEntries } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "설정" };

export default async function SettingsPage() {
  await requireAdmin();
  const entries = await getSermonEntries();

  return (
    <>
      <PageHeader title="설정" />
      <div className="mt-6 max-w-2xl">
        <Card title="설교 다시보기">
          <SettingsForm defaults={entries} />
        </Card>
      </div>
    </>
  );
}
