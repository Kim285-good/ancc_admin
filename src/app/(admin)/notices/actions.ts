"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import * as notices from "@/lib/notices";
import { revalidateSite } from "@/lib/revalidate";

/**
 * 공지사항 Server Action.
 * 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로, 모든 함수가 맨 앞에서 requireAdmin() 을 호출합니다.
 */

type Values = { title: string; content: string; date: string; pinned: boolean };
export type NoticeFormState =
  | { values: Values; errors?: Partial<Record<"title" | "content" | "date", string>>; message?: string; saved?: boolean }
  | undefined;

function validate(form: FormData) {
  const values: Values = {
    title: String(form.get("title") ?? "").trim(),
    // 줄 끝 공백만 정리하고 줄바꿈(문단)은 그대로 둡니다.
    content: String(form.get("content") ?? "").replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "").trim(),
    date: String(form.get("date") ?? "").trim(),
    pinned: form.get("pinned") === "on",
  };
  const errors: NonNullable<NoticeFormState>["errors"] = {};
  if (!values.title) errors.title = "제목을 입력해 주세요.";
  else if (values.title.length > 100) errors.title = "제목은 100자 이내로 입력해 주세요.";
  if (!values.content) errors.content = "내용을 입력해 주세요.";
  else if (values.content.length > 5000) errors.content = "내용은 5,000자 이내로 입력해 주세요.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(Date.parse(values.date))) errors.date = "날짜를 선택해 주세요.";
  return { values, errors, ok: Object.keys(errors).length === 0 };
}

function changed(id?: string) {
  revalidatePath("/notices");
  if (id) revalidatePath(`/notices/${id}`);
  return revalidateSite("notices");
}

export async function createNotice(_prev: NoticeFormState, form: FormData): Promise<NoticeFormState> {
  await requireAdmin();
  const { values, errors, ok } = validate(form);
  if (!ok) return { values, errors };
  await notices.createNotice(values);
  await changed();
  redirect("/notices");
}

export async function updateNotice(id: string, _prev: NoticeFormState, form: FormData): Promise<NoticeFormState> {
  await requireAdmin();
  const { values, errors, ok } = validate(form);
  if (!ok) return { values, errors };
  if (!(await notices.updateNotice(id, values))) return { values, message: "공지를 찾을 수 없습니다. 이미 삭제되었을 수 있습니다." };
  await changed(id);
  return { values, saved: true };
}

export async function deleteNotice(id: string) {
  await requireAdmin();
  if (await notices.deleteNotice(id)) await changed();
  redirect("/notices");
}
