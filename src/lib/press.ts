import "server-only";
import { MongoServerError, ObjectId, type WithId } from "mongodb";
import { getDb } from "@/lib/db/mongodb";
import type { PressFit, PressValues } from "@/lib/press-shared";

/**
 * 언론보도 (collection: press — 홈페이지 ancc 와 같은 컬렉션)
 * 홈페이지는 ancc/src/lib/db/documents.ts 의 toPressArticle 로 읽습니다.
 */
type PressDoc = {
  title: string;
  source: string;
  url: string;
  date: Date;
  /** Cloudinary 주소 또는 홈페이지 public/ 기준 경로("/press/…", 처음 옮긴 기사) */
  photo?: string;
  photoPublicId?: string; // Cloudinary (삭제 정리용)
  fit?: Exclude<PressFit, "cover">;
  featured?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
};

export type PressArticle = PressValues & { id: string };

/** 기사 사진을 올리는 Cloudinary 폴더 */
export const PRESS_IMAGE_FOLDER = "ancc/press";

const press = async () => (await getDb()).collection<PressDoc>("press");

/** Date ↔ "YYYY-MM-DD" (한국 시간 기준, 홈페이지와 같은 규칙) */
const toDateString = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(date);
const fromDateString = (iso: string) => new Date(`${iso}T00:00:00+09:00`);
const parseId = (id: string) => (ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null);

const toArticle = (d: WithId<PressDoc>): PressArticle => ({
  id: d._id.toHexString(),
  title: d.title,
  source: d.source,
  url: d.url,
  date: toDateString(d.date),
  photo: d.photo ?? "",
  photoPublicId: d.photoPublicId ?? "",
  fit: d.fit ?? "cover",
  featured: Boolean(d.featured),
});

/** 저장할 필드. 비어 있는 선택 항목은 undefined 로 두고 아래에서 $unset 합니다. */
const toFields = (v: PressValues) => ({
  title: v.title,
  source: v.source,
  url: v.url,
  date: fromDateString(v.date),
  photo: v.photo || undefined,
  photoPublicId: v.photoPublicId || undefined,
  fit: v.fit === "cover" ? undefined : v.fit,
  featured: v.featured || undefined,
});

const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const isDuplicate = (err: unknown) => err instanceof MongoServerError && err.code === 11000;

/** 홈페이지와 같은 순서: 최신순 */
export async function listPress(): Promise<PressArticle[]> {
  const docs = await (await press()).find().sort({ date: -1, _id: -1 }).toArray();
  return docs.map(toArticle);
}

export async function getPress(id: string): Promise<PressArticle | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const doc = await (await press()).findOne({ _id });
  return doc && toArticle(doc);
}

/** 같은 주소로 이미 등록된 다른 기사가 있는지 */
export async function isUrlTaken(url: string, exceptId?: string) {
  const _id = exceptId ? parseId(exceptId) : null;
  return (await (await press()).countDocuments({ url, ...(_id && { _id: { $ne: _id } }) }, { limit: 1 })) > 0;
}

export async function createPress(values: PressValues): Promise<"ok" | "duplicate"> {
  const now = new Date();
  try {
    await (await press()).insertOne({ ...(defined(toFields(values)) as PressDoc), createdAt: now, updatedAt: now });
    return "ok";
  } catch (err) {
    if (isDuplicate(err)) return "duplicate";
    throw err;
  }
}

export async function updatePress(id: string, values: PressValues): Promise<"ok" | "duplicate" | "missing"> {
  const _id = parseId(id);
  if (!_id) return "missing";
  const fields = toFields(values);
  const empty = Object.entries(fields).flatMap(([k, v]) => (v === undefined ? [[k, ""]] : []));
  try {
    const { matchedCount } = await (await press()).updateOne(
      { _id },
      { $set: { ...defined(fields), updatedAt: new Date() }, ...(empty.length > 0 && { $unset: Object.fromEntries(empty) }) },
    );
    return matchedCount > 0 ? "ok" : "missing";
  } catch (err) {
    if (isDuplicate(err)) return "duplicate";
    throw err;
  }
}

/** 기사를 지우고, 지운 기사를 돌려줍니다. (Cloudinary 정리용) */
export async function deletePress(id: string): Promise<PressArticle | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const doc = await (await press()).findOneAndDelete({ _id });
  return doc && toArticle(doc);
}
