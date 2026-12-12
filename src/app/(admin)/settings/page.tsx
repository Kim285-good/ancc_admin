import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "설정" };

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();

  return (
    <>
      <PageHeader title="설정" />
      <div className="mt-6 max-w-2xl">
        <Card title="설교">
          <SettingsForm defaults={{ sermonsUrl: settings.sermonsUrl ?? "" }} />
        </Card>
      </div>
    </>
  );
}
