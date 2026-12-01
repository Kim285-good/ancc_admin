"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as albums from "@/lib/albums";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createUploadTicket, deleteImage, isCloudinaryConfigured, toPhotoSrc, type UploadTicket } from "@/lib/cloudinary";
import { revalidateSite } from "@/lib/revalidate";

/**
 * 사진첩 Server Action.
 * 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로, 모든 함수가 맨 앞에서 requireAdmin() 을 호출합니다.
 */

export type AlbumFormState =
  | { values: { title: string; date: string; description: string }; errors?: Partial<Record<"title" | "date" | "description", string>>; message?: string }
  | undefined;

function validate(form: FormData) {
  const values = {
    title: String(form.get("title") ?? "").trim(),
    date: String(form.get("date") ?? "").trim(),
    description: String(form.get("description") ?? "").trim(),
  };
  const errors: NonNullable<AlbumFormState>["errors"] = {};
  if (!values.title) errors.title = "제목을 입력해 주세요.";
  else if (values.title.length > 100) errors.title = "제목은 100자 이내로 입력해 주세요.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || Number.isNaN(Date.parse(values.date))) errors.date = "날짜를 선택해 주세요.";
  if (values.description.length > 300) errors.description = "설명은 300자 이내로 입력해 주세요.";
  const ok = Object.keys(errors).length === 0;
  return { values, errors, ok, input: { title: values.title, date: values.date, description: values.description || undefined } };
}

function changed(id?: string) {
  revalidatePath("/albums");
  if (id) revalidatePath(`/albums/${id}`);
  return revalidateSite("albums");
}

export async function createAlbum(_prev: AlbumFormState, form: FormData): Promise<AlbumFormState> {
  await requireAdmin();
  const { values, errors, ok, input } = validate(form);
  if (!ok) return { values, errors };

  const id = await albums.createAlbum(input);
  await changed();
  redirect(`/albums/${id}`);
}

export async function updateAlbum(id: string, _prev: AlbumFormState, form: FormData): Promise<AlbumFormState> {
  await requireAdmin();
  const { values, errors, ok, input } = validate(form);
  if (!ok) return { values, errors };

  if (!(await albums.updateAlbum(id, input))) return { values, message: "사진첩을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다." };
  await changed(id);
  return { values, message: undefined };
}

export async function deleteAlbum(id: string) {
  await requireAdmin();
  const photos = await albums.deleteAlbum(id);
  if (photos) {
    await Promise.all(photos.flatMap((p) => (p.publicId ? [deleteImage(p.publicId)] : [])));
    await changed();
  }
  redirect("/albums");
}

/** 브라우저에서 Cloudinary 로 직접 올릴 수 있도록 서명된 업로드 정보를 줍니다. */
export async function getUploadTicket(id: string): Promise<UploadTicket | { error: string }> {
  await requireAdmin();
  if (!isCloudinaryConfigured()) return { error: "Cloudinary 가 설정되지 않았습니다. .env 의 CLOUDINARY_* 값을 확인하세요." };
  if (!(await albums.getAlbum(id))) return { error: "사진첩을 찾을 수 없습니다." };
  return createUploadTicket(albums.albumFolder(id));
}

export type UploadedPhoto = { url: string; publicId: string; width?: number; height?: number };

/** 브라우저가 Cloudinary 에 올린 사진들을 사진첩에 등록합니다. */
export async function addPhotos(id: string, uploaded: UploadedPhoto[]): Promise<{ error?: string }> {
  await requireAdmin();
  const album = await albums.getAlbum(id);
  if (!album) {
    await Promise.all(uploaded.map((u) => deleteImage(u.publicId)));
    return { error: "사진첩을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다." };
  }

  const folder = albums.albumFolder(id);
  const photos: albums.PhotoDoc[] = [];
  for (const u of uploaded.slice(0, 200)) {
    const src = typeof u.url === "string" && typeof u.publicId === "string" ? toPhotoSrc(u.url, u.publicId, folder) : null;
    if (!src) continue; // 우리 계정·폴더의 이미지가 아니면 무시
    photos.push({
      src,
      alt: album.title,
      publicId: u.publicId,
      ...(Number.isInteger(u.width) && { width: u.width }),
      ...(Number.isInteger(u.height) && { height: u.height }),
    });
  }
  if (photos.length === 0) return { error: "등록할 사진이 없습니다." };

  await albums.addPhotos(id, photos);
  await changed(id);
  return {};
}

export async function deletePhoto(id: string, src: string) {
  await requireAdmin();
  const removed = await albums.removePhoto(id, src);
  if (removed?.publicId) await deleteImage(removed.publicId);
  await changed(id);
}

export async function makeCover(id: string, src: string) {
  await requireAdmin();
  await albums.makeCover(id, src);
  await changed(id);
}
