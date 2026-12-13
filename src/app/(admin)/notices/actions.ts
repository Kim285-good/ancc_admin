"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createUploadTicket, deleteImage, isCloudinaryConfigured, toPhotoSrc, type UploadTicket } from "@/lib/cloudinary";
import * as notices from "@/lib/notices";
import { revalidateSite } from "@/lib/revalidate";
import { imagePublicIds, sanitizeRichText, toPlainText } from "@/lib/rich-text";

/**
 * 공지사항 Server Action.
 * 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로, 모든 함수가 맨 앞에서 requireAdmin() 을 호출합니다.
 */

type Values = { title: string; content: string; date: string; pinned: boolean };
export type NoticeFormState =
  | { values: Values; errors?: Partial<Record<"title" | "content" | "date", string>>; message?: string; saved?: boolean }
  | undefined;

function validate(form: FormData) {
  // 편집기가 만든 HTML 을 저장 전에 안전하게 걸러냅니다. (허용한 서식·우리 계정 사진만 남김)
  const content = sanitizeRichText(String(form.get("content") ?? ""));
  const values: Values = {
    title: String(form.get("title") ?? "").trim(),
    content,
    date: String(form.get("date") ?? "").trim(),
    pinned: form.get("pinned") === "on",
  };
  const errors: NonNullable<NoticeFormState>["errors"] = {};
  if (!values.title) errors.title = "제목을 입력해 주세요.";
  else if (values.title.length > 100) errors.title = "제목은 100자 이내로 입력해 주세요.";
  const text = toPlainText(content);
  if (!text && !/<img\s/i.test(content)) errors.content = "내용을 입력해 주세요.";
  else if (text.length > 5000) errors.content = "내용은 5,000자 이내로 입력해 주세요.";
  else if (content.length > 100_000) errors.content = "내용이 너무 깁니다. 글자 서식이나 사진을 줄여 주세요.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(Date.parse(values.date))) errors.date = "날짜를 선택해 주세요.";
  const input = { ...values, imagePublicIds: imagePublicIds(content, notices.NOTICE_IMAGE_FOLDER) };
  return { values, input, errors, ok: Object.keys(errors).length === 0 };
}

function changed(id?: string) {
  revalidatePath("/notices");
  if (id) revalidatePath(`/notices/${id}`);
  return revalidateSite("notices");
}

export async function createNotice(_prev: NoticeFormState, form: FormData): Promise<NoticeFormState> {
  await requireAdmin();
  const { values, input, errors, ok } = validate(form);
  if (!ok) return { values, errors };
  await notices.createNotice(input);
  await changed();
  redirect("/notices");
}

export async function updateNotice(id: string, _prev: NoticeFormState, form: FormData): Promise<NoticeFormState> {
  await requireAdmin();
  const { values, input, errors, ok } = validate(form);
  if (!ok) return { values, errors };
  const before = await notices.getNotice(id);
  if (!before || !(await notices.updateNotice(id, input))) return { values, message: "공지를 찾을 수 없습니다. 이미 삭제되었을 수 있습니다." };
  // 본문에서 뺀 사진은 Cloudinary 에서도 지웁니다.
  await Promise.all(before.imagePublicIds.filter((p) => !input.imagePublicIds.includes(p)).map((p) => deleteImage(p)));
  await changed(id);
  return { values, saved: true };
}

export async function deleteNotice(id: string) {
  await requireAdmin();
  const publicIds = await notices.deleteNotice(id);
  if (publicIds) {
    await Promise.all(publicIds.map((p) => deleteImage(p)));
    await changed();
  }
  redirect("/notices");
}

/* ── 본문 사진 올리기 (브라우저 → Cloudinary 직접 업로드) ── */

export async function getNoticeUploadTicket(): Promise<UploadTicket | { error: string }> {
  await requireAdmin();
  if (!isCloudinaryConfigured()) return { error: "Cloudinary 가 설정되지 않았습니다. .env 의 CLOUDINARY_* 값을 확인하세요." };
  return createUploadTicket(notices.NOTICE_IMAGE_FOLDER);
}

/** 브라우저가 올린 결과가 우리 계정·폴더의 사진인지 확인하고, 본문에 넣을 주소를 돌려줍니다. */
export async function confirmNoticeImage(url: string, publicId: string): Promise<{ src: string } | { error: string }> {
  await requireAdmin();
  const src = toPhotoSrc(url, publicId, notices.NOTICE_IMAGE_FOLDER);
  return src ? { src } : { error: "사진을 확인하지 못했습니다. 다시 시도해 주세요." };
}
