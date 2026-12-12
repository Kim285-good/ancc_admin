"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { revalidateSite } from "@/lib/revalidate";
import { updateSettings } from "@/lib/settings";

export type SettingsFormState = { values: { sermonsUrl: string }; error?: string; saved?: boolean } | undefined;

/** 사이트 설정 저장. 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로 맨 앞에서 확인합니다. */
export async function saveSettings(_prev: SettingsFormState, form: FormData): Promise<SettingsFormState> {
  await requireAdmin();
  const sermonsUrl = String(form.get("sermonsUrl") ?? "").trim();
  const values = { sermonsUrl };

  if (sermonsUrl) {
    let url: URL;
    try {
      url = new URL(sermonsUrl);
    } catch {
      return { values, error: "주소 형식이 올바르지 않습니다. https:// 로 시작하는 전체 주소를 넣어 주세요." };
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return { values, error: "http(s):// 로 시작하는 주소만 쓸 수 있습니다." };
    if (sermonsUrl.length > 500) return { values, error: "주소가 너무 깁니다." };
  }

  await updateSettings({ sermonsUrl });
  revalidatePath("/settings");
  await revalidateSite("settings");
  return { values, saved: true };
}
