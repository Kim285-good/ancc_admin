"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { revalidateSite } from "@/lib/revalidate";
import { SERMON_SERVICES, sermonEntries, type SermonEntries } from "@/lib/sermon-services";
import { updateSermonEntries } from "@/lib/settings";

/** errors 의 키는 입력칸 이름 (예: "sundayMorning.url") */
export type SettingsFormState = { values: SermonEntries; errors?: Record<string, string>; saved?: boolean } | undefined;

const MAX_TEXT = 100;

function linkError(value: string) {
  if (!value) return undefined;
  if (value.length > 500) return "주소가 너무 깁니다.";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "주소 형식이 올바르지 않습니다. https:// 로 시작하는 전체 주소를 넣어 주세요.";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "http(s):// 로 시작하는 주소만 쓸 수 있습니다.";
}

/** 사이트 설정 저장. 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로 맨 앞에서 확인합니다. */
export async function saveSettings(_prev: SettingsFormState, form: FormData): Promise<SettingsFormState> {
  await requireAdmin();
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const values = sermonEntries((key) => ({
    url: text(`${key}.url`),
    preacher: text(`${key}.preacher`),
    scripture: text(`${key}.scripture`),
  }));

  const errors: Record<string, string> = {};
  for (const { key } of SERMON_SERVICES) {
    const error = linkError(values[key].url);
    if (error) errors[`${key}.url`] = error;
    for (const field of ["preacher", "scripture"] as const) {
      if (values[key][field].length > MAX_TEXT) errors[`${key}.${field}`] = `${MAX_TEXT}자 이하로 입력해 주세요.`;
    }
  }
  if (Object.keys(errors).length > 0) return { values, errors };

  await updateSermonEntries(values);
  revalidatePath("/settings");
  await revalidateSite("settings");
  return { values, saved: true };
}
