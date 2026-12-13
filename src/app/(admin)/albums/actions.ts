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

export type AlbumValues = { title: string; date: string; description: string };
export type AlbumErrors = Partial<Record<keyof AlbumValues, string>>;
export type AlbumFormState = { values: AlbumValues; errors?: AlbumErrors; message?: string } | undefined;

const NO_CLOUDINARY = "Cloudinary 가 설정되지 않았습니다. 환경 변수 CLOUDINARY_* 값을 확인하세요.";

function validate(raw: Record<keyof AlbumValues, unknown>) {
  const values: AlbumValues = {
    title: String(raw.title ?? "").trim(),
    date: String(raw.date ?? "").trim(),
    description: String(raw.description ?? "").trim(),
  };
  const errors: AlbumErrors = {};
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

/**
 * 사진첩 등록 1단계: 입력값을 확인하고, 사진을 올릴 폴더(사진첩 id)와 업로드 정보를 줍니다.
 * 이때는 아직 DB에 아무것도 저장하지 않습니다. reuseId: 실패 후 다시 시도할 때 앞서 받은 id
 */
export async function prepareAlbum(
  values: AlbumValues,
  reuseId: string | null,
): Promise<{ errors?: AlbumErrors; message?: string; ticket?: undefined } | { id: string; ticket: UploadTicket; errors?: undefined; message?: undefined }> {
  await requireAdmin();
  const { errors, ok } = validate(values);
  if (!ok) return { errors };
  if (!isCloudinaryConfigured()) return { message: NO_CLOUDINARY };
  const id = reuseId && albums.isAlbumId(reuseId) ? reuseId : albums.newAlbumId();
  return { id, ticket: createUploadTicket(albums.albumFolder(id)) };
}

/** 사진첩 등록 2단계: 사진을 모두 올린 뒤 사진첩을 사진과 함께 저장합니다. */
export async function createAlbum(id: string, values: AlbumValues, uploaded: UploadedPhoto[]): Promise<{ error?: string }> {
  await requireAdmin();
  const { errors, ok, input } = validate(values);
  if (!ok) return { error: Object.values(errors)[0] };
  if (!albums.isAlbumId(id)) return { error: "등록하지 못했습니다. 화면을 새로고침한 뒤 다시 시도해 주세요." };
  const photos = toPhotoDocs(id, input.title, uploaded);
  if (photos.length === 0) return { error: "등록할 사진이 없습니다." };

  await albums.createAlbum(id, input, photos);
  await changed();
  return {};
}

export async function updateAlbum(id: string, _prev: AlbumFormState, form: FormData): Promise<AlbumFormState> {
  await requireAdmin();
  const { values, errors, ok, input } = validate({
    title: form.get("title"),
    date: form.get("date"),
    description: form.get("description"),
  });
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
  if (!isCloudinaryConfigured()) return { error: NO_CLOUDINARY };
  if (!(await albums.getAlbum(id))) return { error: "사진첩을 찾을 수 없습니다." };
  return createUploadTicket(albums.albumFolder(id));
}

export type UploadedPhoto = { url: string; publicId: string; width?: number; height?: number };

/** 브라우저가 보내온 업로드 결과를 확인해 DB에 저장할 모양으로 바꿉니다. */
function toPhotoDocs(id: string, title: string, uploaded: UploadedPhoto[]) {
  const folder = albums.albumFolder(id);
  const photos: albums.PhotoDoc[] = [];
  for (const u of uploaded.slice(0, 200)) {
    const src = typeof u.url === "string" && typeof u.publicId === "string" ? toPhotoSrc(u.url, u.publicId, folder) : null;
    if (!src) continue; // 우리 계정·폴더의 이미지가 아니면 무시
    photos.push({
      src,
      alt: title,
      publicId: u.publicId,
      ...(Number.isInteger(u.width) && { width: u.width }),
      ...(Number.isInteger(u.height) && { height: u.height }),
    });
  }
  return photos;
}

/** 브라우저가 Cloudinary 에 올린 사진들을 사진첩에 등록합니다. */
export async function addPhotos(id: string, uploaded: UploadedPhoto[]): Promise<{ error?: string }> {
  await requireAdmin();
  const album = await albums.getAlbum(id);
  if (!album) {
    await Promise.all(uploaded.map((u) => deleteImage(u.publicId)));
    return { error: "사진첩을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다." };
  }

  const photos = toPhotoDocs(id, album.title, uploaded);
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
