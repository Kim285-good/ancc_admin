import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "@/lib/db/mongodb";

/**
 * 사진첩 (collection: albums — 홈페이지 ancc 와 같은 컬렉션)
 * 홈페이지는 ancc/src/lib/db/documents.ts 의 toAlbum 으로 title/date/description/photos(src, alt) 를 읽습니다.
 * publicId 등 나머지 필드는 관리자 페이지에서만 씁니다.
 */

export type PhotoDoc = {
  src: string;
  alt: string;
  publicId?: string; // Cloudinary (예시 데이터에는 없을 수 있음)
  width?: number;
  height?: number;
};

export type AlbumDoc = {
  title: string;
  date: Date;
  description?: string;
  photos: PhotoDoc[];
  createdAt?: Date;
  updatedAt?: Date;
};

export type Album = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  description?: string;
  photos: PhotoDoc[];
};

export type AlbumInput = { title: string; date: string; description?: string };

const albums = async () => (await getDb()).collection<AlbumDoc>("albums");

/** Date → "YYYY-MM-DD" (한국 시간 기준) */
const toDateString = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(date);
/** "YYYY-MM-DD" → Date (한국 시간 자정) — 홈페이지와 같은 규칙 */
const fromDateString = (iso: string) => new Date(`${iso}T00:00:00+09:00`);

export const todayString = () => toDateString(new Date());

const parseId = (id: string) => (typeof id === "string" && id.length === 24 && ObjectId.isValid(id) ? new ObjectId(id) : null);

const toAlbum = (d: WithId<AlbumDoc>): Album => ({
  id: d._id.toHexString(),
  title: d.title,
  date: toDateString(d.date),
  ...(d.description && { description: d.description }),
  photos: (d.photos ?? []).map((p) => ({ ...p })),
});

/** Cloudinary 에 올릴 폴더 (사진첩마다 따로) */
export const albumFolder = (id: string) => `ancc/albums/${id}`;

export async function listAlbums(): Promise<Album[]> {
  const docs = await (await albums()).find().sort({ date: -1, _id: -1 }).toArray();
  return docs.map(toAlbum);
}

export async function getAlbum(id: string): Promise<Album | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const doc = await (await albums()).findOne({ _id });
  return doc && toAlbum(doc);
}

export const newAlbumId = () => new ObjectId().toHexString();
export const isAlbumId = (id: string) => parseId(id) !== null;

/** 사진첩을 사진과 함께 저장합니다. 같은 id 로 다시 불려도(응답이 끊겨 다시 시도한 경우) 하나만 저장됩니다. */
export async function createAlbum(id: string, input: AlbumInput, photos: PhotoDoc[]) {
  const now = new Date();
  const doc = {
    title: input.title,
    date: fromDateString(input.date),
    ...(input.description && { description: input.description }),
    photos,
    createdAt: now,
    updatedAt: now,
  };
  await (await albums()).updateOne({ _id: new ObjectId(id) }, { $setOnInsert: doc }, { upsert: true });
}

export async function updateAlbum(id: string, input: AlbumInput) {
  const _id = parseId(id);
  if (!_id) return false;
  const $set = { title: input.title, date: fromDateString(input.date), updatedAt: new Date() };
  const { matchedCount } = await (await albums()).updateOne(
    { _id },
    input.description
      ? { $set: { ...$set, description: input.description } }
      : { $set, $unset: { description: "" } },
  );
  return matchedCount > 0;
}

/** 사진첩을 지우고, 지운 사진첩의 사진 목록을 돌려줍니다. (Cloudinary 정리용) */
export async function deleteAlbum(id: string): Promise<PhotoDoc[] | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const doc = await (await albums()).findOneAndDelete({ _id });
  return doc ? doc.photos ?? [] : null;
}

export async function addPhotos(id: string, photos: PhotoDoc[]) {
  const _id = parseId(id);
  if (!_id || photos.length === 0) return false;
  const { matchedCount } = await (await albums()).updateOne(
    { _id },
    { $push: { photos: { $each: photos } }, $set: { updatedAt: new Date() } },
  );
  return matchedCount > 0;
}

/** 사진 한 장을 빼고, 뺀 사진을 돌려줍니다. */
export async function removePhoto(id: string, src: string): Promise<PhotoDoc | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const before = await (await albums()).findOneAndUpdate(
    { _id, "photos.src": src },
    { $pull: { photos: { src } }, $set: { updatedAt: new Date() } },
  );
  return before?.photos.find((p) => p.src === src) ?? null;
}

/** 사진을 맨 앞(대표 사진)으로 옮깁니다. */
export async function makeCover(id: string, src: string) {
  const _id = parseId(id);
  if (!_id) return false;
  const col = await albums();
  const doc = await col.findOne({ _id });
  const photo = doc?.photos.find((p) => p.src === src);
  if (!doc || !photo) return false;
  const photos = [photo, ...doc.photos.filter((p) => p.src !== src)];
  await col.updateOne({ _id }, { $set: { photos, updatedAt: new Date() } });
  return true;
}
