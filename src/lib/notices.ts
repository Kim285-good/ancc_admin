import "server-only";
import { ObjectId, type WithId } from "mongodb";
import { getDb } from "@/lib/db/mongodb";

/**
 * 공지사항 (collection: notices — 홈페이지 ancc 와 같은 컬렉션)
 * 홈페이지는 ancc/src/lib/db/documents.ts 의 toNotice 로 title/content/date/pinned 를 읽습니다.
 * content: format 이 "html" 이면 서식 있는 HTML(관리자 편집기), 없으면 예전 일반 글(줄바꿈 = 문단)입니다.
 */
type NoticeDoc = {
  title: string;
  content: string;
  format?: "html";
  imagePublicIds?: string[]; // 본문 사진 (Cloudinary, 삭제 정리용)
  date: Date;
  pinned?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
};

export type Notice = { id: string; title: string; content: string; format?: "html"; imagePublicIds: string[]; date: string; pinned: boolean };
export type NoticeInput = { title: string; content: string; imagePublicIds: string[]; date: string; pinned: boolean };

/** 본문 사진을 올리는 Cloudinary 폴더 */
export const NOTICE_IMAGE_FOLDER = "ancc/notices";

const notices = async () => (await getDb()).collection<NoticeDoc>("notices");

/** Date ↔ "YYYY-MM-DD" (한국 시간 기준, 홈페이지와 같은 규칙) */
const toDateString = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(date);
const fromDateString = (iso: string) => new Date(`${iso}T00:00:00+09:00`);
const parseId = (id: string) => (ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null);

const toNotice = (d: WithId<NoticeDoc>): Notice => ({
  id: d._id.toHexString(),
  title: d.title,
  content: d.content,
  ...(d.format === "html" && { format: "html" as const }),
  imagePublicIds: d.imagePublicIds ?? [],
  date: toDateString(d.date),
  pinned: Boolean(d.pinned),
});

/** 홈페이지와 같은 순서: 중요 공지 먼저, 그다음 최신순 */
export async function listNotices(): Promise<Notice[]> {
  const docs = await (await notices()).find().sort({ pinned: -1, date: -1, _id: -1 }).toArray();
  return docs.map(toNotice);
}

export async function getNotice(id: string): Promise<Notice | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const doc = await (await notices()).findOne({ _id });
  return doc && toNotice(doc);
}

export async function createNotice(input: NoticeInput): Promise<string> {
  const now = new Date();
  const { insertedId } = await (await notices()).insertOne({
    title: input.title,
    content: input.content,
    format: "html",
    imagePublicIds: input.imagePublicIds,
    date: fromDateString(input.date),
    ...(input.pinned && { pinned: true }),
    createdAt: now,
    updatedAt: now,
  });
  return insertedId.toHexString();
}

export async function updateNotice(id: string, input: NoticeInput) {
  const _id = parseId(id);
  if (!_id) return false;
  const $set = {
    title: input.title,
    content: input.content,
    format: "html" as const,
    imagePublicIds: input.imagePublicIds,
    date: fromDateString(input.date),
    updatedAt: new Date(),
  };
  const { matchedCount } = await (await notices()).updateOne(
    { _id },
    input.pinned ? { $set: { ...$set, pinned: true } } : { $set, $unset: { pinned: "" } },
  );
  return matchedCount > 0;
}

/** 공지를 지우고, 지운 공지의 본문 사진 publicId 를 돌려줍니다. (Cloudinary 정리용) */
export async function deleteNotice(id: string): Promise<string[] | null> {
  const _id = parseId(id);
  if (!_id) return null;
  const doc = await (await notices()).findOneAndDelete({ _id });
  return doc ? (doc.imagePublicIds ?? []) : null;
}
