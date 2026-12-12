import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { getDb } from "@/lib/db/mongodb";

/**
 * 부설기관 상담 예약 (collection: consultations — 홈페이지 ancc 와 같은 컬렉션)
 * 문서 구조는 ancc/src/lib/consultations.ts 의 ConsultationDoc 을 따릅니다.
 */
export const CONSULT_STATUS = {
  new: "신규",
  contacted: "연락함",
  done: "상담 완료",
  canceled: "취소",
} as const;
export type ConsultStatus = keyof typeof CONSULT_STATUS;

type ConsultationDoc = {
  affiliate: string;
  parentName: string;
  phone: string;
  childName?: string;
  childBirthDate?: string;
  program: string;
  preferredDate: string;
  preferredTime: string;
  message?: string;
  status: ConsultStatus;
  adminMemo?: string;
  createdAt: Date;
  updatedAt?: Date;
};

export type Consultation = ConsultationDoc & { id: string };

let indexesReady: Promise<unknown> | undefined;

/** 홈페이지(ancc/src/lib/consultations.ts)와 같은 인덱스. 어느 쪽이 먼저 열어도 한 번만 만들어집니다. */
async function col() {
  const c = (await getDb()).collection<ConsultationDoc>("consultations");
  indexesReady ??= Promise.all([
    c.createIndex({ createdAt: -1 }),
    c.createIndex({ status: 1, createdAt: -1 }),
    c.createIndex({ phone: 1, createdAt: -1 }),
  ]).catch((err) => {
    indexesReady = undefined;
    throw err;
  });
  await indexesReady;
  return c;
}
const toId = (id: string) => (ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null);

export async function listConsultations(status?: string) {
  const filter: Filter<ConsultationDoc> = status && status in CONSULT_STATUS ? { status: status as ConsultStatus } : {};
  const c = await col();
  const [docs, counts] = await Promise.all([
    // 최근 신청 순 (최대 200건)
    c.find(filter).sort({ createdAt: -1 }).limit(200).toArray(),
    c.aggregate<{ _id: ConsultStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
  ]);
  return {
    items: docs.map(({ _id, ...rest }) => ({ ...rest, id: _id.toHexString() })),
    counts: Object.fromEntries(counts.map((x) => [x._id, x.n])) as Partial<Record<ConsultStatus, number>>,
  };
}

export async function updateConsultation(id: string, input: { status: ConsultStatus; adminMemo: string }) {
  const _id = toId(id);
  if (!_id) return false;
  const r = await (await col()).updateOne(
    { _id },
    { $set: { status: input.status, adminMemo: input.adminMemo, updatedAt: new Date() } },
  );
  return r.matchedCount > 0;
}

export async function deleteConsultation(id: string) {
  const _id = toId(id);
  if (!_id) return false;
  const r = await (await col()).deleteOne({ _id });
  return r.deletedCount > 0;
}
