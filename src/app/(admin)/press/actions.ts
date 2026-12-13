"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createUploadTicket, deleteImage, isCloudinaryConfigured, toPhotoSrc, uploadFromUrl, type UploadTicket } from "@/lib/cloudinary";
import * as press from "@/lib/press";
import { importArticle, normalizeArticleUrl } from "@/lib/press-import";
import { PRESS_FITS, type ImportedArticle, type PressFormState, type PressValues } from "@/lib/press-shared";
import { revalidateSite } from "@/lib/revalidate";

/**
 * 언론보도 Server Action.
 * 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로, 모든 함수가 맨 앞에서 requireAdmin() 을 호출합니다.
 */

const DUPLICATE = "이미 등록된 기사입니다.";
const MISSING = "기사를 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.";

function validate(form: FormData) {
  const get = (name: string) => String(form.get(name) ?? "").trim();
  const url = normalizeArticleUrl(get("url"));
  const values: PressValues = {
    url: url ?? get("url"),
    title: get("title"),
    source: get("source"),
    date: get("date"),
    photo: get("photo"),
    photoPublicId: get("photoPublicId"),
    fit: PRESS_FITS.find((f) => f.value === get("fit"))?.value ?? "cover",
    featured: form.get("featured") === "on",
  };
  const errors: NonNullable<NonNullable<PressFormState>["errors"]> = {};
  if (!url) errors.url = "기사 주소를 확인해 주세요.";
  if (!values.title) errors.title = "제목을 입력해 주세요.";
  else if (values.title.length > 200) errors.title = "제목은 200자 이내로 입력해 주세요.";
  if (!values.source) errors.source = "신문사를 입력해 주세요.";
  else if (values.source.length > 50) errors.source = "신문사는 50자 이내로 입력해 주세요.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(Date.parse(values.date))) errors.date = "날짜를 선택해 주세요.";
  return { values, errors, ok: Object.keys(errors).length === 0 };
}

/** 저장할 사진을 정합니다. 그대로면 그대로, 직접 올린 사진이면 확인만, 신문사 사진이면 Cloudinary 로 옮깁니다. */
async function settlePhoto(values: PressValues, before?: press.PressArticle): Promise<{ photo: string; photoPublicId: string } | { error: string }> {
  const { photo, photoPublicId } = values;
  if (!photo) return { photo: "", photoPublicId: "" };
  if (before && photo === before.photo) return { photo, photoPublicId: before.photoPublicId };
  if (!isCloudinaryConfigured()) return { error: "Cloudinary 가 설정되지 않아 사진을 저장할 수 없습니다." };
  if (photoPublicId) {
    const src = toPhotoSrc(photo, photoPublicId, press.PRESS_IMAGE_FOLDER);
    return src ? { photo: src, photoPublicId } : { error: "사진을 확인하지 못했습니다. 다시 올려 주세요." };
  }
  const uploaded = /^https?:\/\//.test(photo) ? await uploadFromUrl(photo, press.PRESS_IMAGE_FOLDER) : null;
  return uploaded ? { photo: uploaded.src, photoPublicId: uploaded.publicId } : { error: "신문사 사진을 가져오지 못했습니다. 사진을 직접 올리거나 빼고 저장해 주세요." };
}

function changed(id?: string) {
  revalidatePath("/press");
  if (id) revalidatePath(`/press/${id}`);
  return revalidateSite("press");
}

/** 기사 주소에서 제목 · 신문사 · 날짜 · 사진을 불러옵니다. (저장은 하지 않음) */
export async function loadArticle(input: string): Promise<{ article: ImportedArticle } | { error: string }> {
  await requireAdmin();
  const url = normalizeArticleUrl(String(input));
  if (!url) return { error: "기사 주소를 확인해 주세요." };
  if (await press.isUrlTaken(url)) return { error: DUPLICATE };
  const article = await importArticle(url);
  return article ? { article } : { error: "기사를 불러오지 못했습니다. 아래에 직접 입력해 주세요." };
}

export async function createPress(_prev: PressFormState, form: FormData): Promise<PressFormState> {
  await requireAdmin();
  const { values, errors, ok } = validate(form);
  if (!ok) return { values, errors };
  // 사진을 올리기 전에 먼저 확인해, 저장되지 않을 사진이 남지 않도록 합니다.
  if (await press.isUrlTaken(values.url)) return { values, errors: { url: DUPLICATE } };
  const photo = await settlePhoto(values);
  if ("error" in photo) return { values, errors: { photo: photo.error } };
  if ((await press.createPress({ ...values, ...photo })) === "duplicate") {
    if (photo.photoPublicId) await deleteImage(photo.photoPublicId);
    return { values: { ...values, photo: "", photoPublicId: "" }, errors: { url: DUPLICATE } };
  }
  await changed();
  redirect("/press");
}

export async function updatePress(id: string, _prev: PressFormState, form: FormData): Promise<PressFormState> {
  await requireAdmin();
  const { values, errors, ok } = validate(form);
  if (!ok) return { values, errors };
  const before = await press.getPress(id);
  if (!before) return { values, message: MISSING };
  if (await press.isUrlTaken(values.url, id)) return { values, errors: { url: DUPLICATE } };
  const photo = await settlePhoto(values, before);
  if ("error" in photo) return { values, errors: { photo: photo.error } };
  const next = { ...values, ...photo };
  const result = await press.updatePress(id, next);
  if (result !== "ok") return { values: next, ...(result === "duplicate" ? { errors: { url: DUPLICATE } } : { message: MISSING }) };
  // 바꾸거나 뺀 예전 사진은 Cloudinary 에서도 지웁니다.
  if (before.photoPublicId && before.photoPublicId !== photo.photoPublicId) await deleteImage(before.photoPublicId);
  await changed(id);
  return { values: next, saved: true };
}

export async function deletePress(id: string) {
  await requireAdmin();
  const removed = await press.deletePress(id);
  if (removed) {
    if (removed.photoPublicId) await deleteImage(removed.photoPublicId);
    await changed();
  }
  redirect("/press");
}

/** 사진을 직접 올릴 때: 브라우저 → Cloudinary 업로드 정보 */
export async function getPressUploadTicket(): Promise<UploadTicket | { error: string }> {
  await requireAdmin();
  if (!isCloudinaryConfigured()) return { error: "Cloudinary 가 설정되지 않았습니다. .env 의 CLOUDINARY_* 값을 확인하세요." };
  return createUploadTicket(press.PRESS_IMAGE_FOLDER);
}
