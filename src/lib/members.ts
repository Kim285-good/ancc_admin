import "server-only";
import { ObjectId, type Filter, type WithId } from "mongodb";
import { getDb } from "@/lib/db/mongodb";
import type { MemberPhoto } from "@/lib/cloudinary";
import type { MemberValues } from "@/lib/member-validation";

/**
 * 회원 (collection: users — 홈페이지 ancc 와 같은 컬렉션)
 * 문서 구조는 ancc/src/lib/auth/users.ts 의 UserDoc 을 따릅니다.
 * 비밀번호 해시는 DB 에서 "있음/없음"(hasPassword)으로만 바꿔서 가져옵니다.
 */

export { GENDER_LABELS, METHOD_LABELS, MOKJANGS, POSITIONS } from "./members-shared";

type MemberDoc = {
  name: string;
  email?: string;
  emailVerifiedAt?: Date;
  phone?: string;
  address?: { zonecode: string; address: string; detail?: string };
  birthDate?: string;
  gender?: string;
  position?: string;
  mokjang?: string; // 소속 목장
  photo?: MemberPhoto;
  vehicles?: { plate: string; model?: string; color?: string; createdAt?: Date }[]; // 홈페이지 마이페이지에서 등록
  passwordHash?: string;
  role: "member" | "admin";
  accounts?: { provider: string; providerAccountId: string }[];
  privacyAgreedAt?: Date;
  createdAt: Date;
  updatedAt?: Date;
  lastLoginAt?: Date;
};

export type Member = Omit<MemberDoc, "passwordHash" | "accounts"> & {
  id: string;
  /** 로그인 방법: "email" + 연결된 소셜 계정 */
  methods: string[];
  /** 이메일 인증으로 표시할지. 카카오가 연결된 회원은 인증 절차가 없으므로 인증으로 봅니다. (홈페이지 needsEmailVerification 과 같은 규칙) */
  emailVerified: boolean;
};

const PAGE_SIZE = 20;

const users = async () => (await getDb()).collection<MemberDoc>("users");

type SafeDoc = WithId<Omit<MemberDoc, "passwordHash">> & { hasPassword: boolean };

/** 비밀번호 해시 대신 hasPassword 만 남깁니다. (aggregate 파이프라인 마지막에 붙임) */
const hidePassword = [
  { $set: { hasPassword: { $eq: [{ $type: "$passwordHash" }, "string"] } } },
  { $unset: "passwordHash" },
];

const toMember = ({ _id, hasPassword, accounts, ...rest }: SafeDoc): Member => ({
  ...rest,
  id: _id.toHexString(),
  methods: [...(hasPassword ? ["email"] : []), ...(accounts ?? []).map((a) => a.provider)],
  emailVerified: Boolean(rest.email && (rest.emailVerifiedAt || accounts?.some((a) => a.provider === "kakao"))),
});

// ── 현황 ──────────────────────────────────────────────

export type MemberStats = {
  total: number;
  recent30: number;
  verified: number;
  admins: number;
  byPosition: { key: string; count: number }[];
  byMokjang: { key: string; count: number }[];
  byGender: { key: string; count: number }[];
};

export async function getMemberStats(): Promise<MemberStats> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const group = (field: string) => [{ $group: { _id: field, count: { $sum: 1 } } }, { $sort: { count: -1 as const } }];

  const [r] = await (await users())
    .aggregate<{
      total: { n: number }[];
      recent30: { n: number }[];
      verified: { n: number }[];
      admins: { n: number }[];
      byPosition: { _id: string | null; count: number }[];
      byMokjang: { _id: string | null; count: number }[];
      byGender: { _id: string | null; count: number }[];
    }>([
      {
        $facet: {
          total: [{ $count: "n" }],
          recent30: [{ $match: { createdAt: { $gte: since } } }, { $count: "n" }],
          verified: [
            { $match: { email: { $type: "string" }, $or: [{ emailVerifiedAt: { $type: "date" } }, { "accounts.provider": "kakao" }] } },
            { $count: "n" },
          ],
          admins: [{ $match: { role: "admin" } }, { $count: "n" }],
          byPosition: group("$position"),
          byMokjang: group("$mokjang"),
          byGender: group("$gender"),
        },
      },
    ])
    .toArray();

  const n = (a: { n: number }[]) => a[0]?.n ?? 0;
  const rows = (a: { _id: string | null; count: number }[]) => a.map((x) => ({ key: x._id ?? "", count: x.count }));
  return {
    total: n(r.total),
    recent30: n(r.recent30),
    verified: n(r.verified),
    admins: n(r.admins),
    byPosition: rows(r.byPosition),
    byMokjang: rows(r.byMokjang),
    byGender: rows(r.byGender),
  };
}

// ── 목록 ──────────────────────────────────────────────

export type MemberQuery = { q?: string; position?: string; mokjang?: string; page?: number };

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listMembers({ q, position, mokjang, page = 1 }: MemberQuery) {
  const filter: Filter<MemberDoc> = {};
  const keyword = q?.trim().slice(0, 50);
  if (keyword) {
    const re = new RegExp(escapeRegex(keyword), "i");
    // 연락처는 하이픈 없이 입력해도 찾을 수 있게 숫자만 비교합니다. (010-1234-5678 ↔ 01012345678)
    const digits = keyword.replace(/\D/g, "");
    const phoneRe = digits.length >= 3 ? new RegExp(digits.split("").join("-?")) : null;
    // 차량 번호는 공백·하이픈 없이 저장되어 있으므로 검색어에서도 빼고 비교합니다. (12가 3456 → 12가3456)
    const plate = keyword.replace(/[\s-]/g, "");
    const plateRe = /[가-힣]/.test(plate) || digits.length >= 4 ? new RegExp(escapeRegex(plate)) : null;
    filter.$or = [
      { name: re },
      { email: re },
      ...(phoneRe ? [{ phone: phoneRe }] : [{ phone: re }]),
      ...(plateRe ? [{ "vehicles.plate": plateRe }] : []),
    ];
  }
  if (position === "none") filter.position = { $exists: false };
  else if (position) filter.position = position;
  if (mokjang === "none") filter.mokjang = { $exists: false };
  else if (mokjang) filter.mokjang = mokjang;

  const col = await users();
  const current = Math.max(1, Math.floor(page) || 1);
  const [total, docs] = await Promise.all([
    col.countDocuments(filter),
    col
      .aggregate<SafeDoc>([
        { $match: filter },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (current - 1) * PAGE_SIZE },
        { $limit: PAGE_SIZE },
        ...hidePassword,
      ])
      .toArray(),
  ]);
  return { members: docs.map(toMember), total, page: current, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getMember(id: string): Promise<Member | null> {
  if (!ObjectId.isValid(id) || id.length !== 24) return null;
  const [doc] = await (await users())
    .aggregate<SafeDoc>([{ $match: { _id: new ObjectId(id) } }, ...hidePassword])
    .toArray();
  return doc ? toMember(doc) : null;
}

// ── 수정 · 권한 · 탈퇴 ─────────────────────────────────

export class EmailTakenError extends Error {}
export class LastAdminError extends Error {}

const toObjectId = (id: string) => (ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null);
const isDuplicateKey = (err: unknown) => typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

/** 회원 정보 수정. 이메일이 바뀌면 이메일 인증을 해제합니다. (홈페이지와 같은 규칙) */
export async function updateMember(id: string, v: MemberValues) {
  const _id = toObjectId(id);
  const col = await users();
  const before = _id && (await col.findOne({ _id }, { projection: { email: 1 } }));
  if (!before) return { found: false as const };

  const emailChanged = v.email !== before.email;
  try {
    await col.updateOne(
      { _id: before._id },
      {
        $set: {
          name: v.name,
          email: v.email,
          phone: v.phone,
          birthDate: v.birthDate,
          gender: v.gender,
          position: v.position,
          mokjang: v.mokjang,
          address: { zonecode: v.zonecode, address: v.address, ...(v.addressDetail && { detail: v.addressDetail }) },
          updatedAt: new Date(),
        },
        ...(emailChanged && { $unset: { emailVerifiedAt: "" } }),
      },
    );
  } catch (err) {
    if (isDuplicateKey(err)) throw new EmailTakenError();
    throw err;
  }
  return { found: true as const, emailChanged };
}

/** 권한 변경. 마지막 관리자는 해제할 수 없습니다. */
export async function setRole(id: string, role: "member" | "admin") {
  const _id = toObjectId(id);
  if (!_id) return false;
  const col = await users();
  if (role === "member") {
    const target = await col.findOne({ _id }, { projection: { role: 1 } });
    if (target?.role === "admin" && (await col.countDocuments({ role: "admin" })) <= 1) throw new LastAdminError();
  }
  const r = await col.updateOne({ _id }, { $set: { role, updatedAt: new Date() } });
  return r.matchedCount > 0;
}

/**
 * 탈퇴 처리: 회원 문서와 메일 인증 토큰을 지우고, 지운 회원의 증명사진 정보를 돌려줍니다. (사진 정리는 호출하는 쪽에서)
 * 홈페이지는 세션을 1분마다 DB와 맞추므로, 지워진 회원은 곧 자동 로그아웃됩니다.
 */
export async function deleteMember(id: string) {
  const _id = toObjectId(id);
  if (!_id) return null;
  const db = await getDb();
  const col = db.collection<MemberDoc>("users");
  const doc = await col.findOne({ _id }, { projection: { role: 1, photo: 1 } });
  if (!doc) return null;
  if (doc.role === "admin" && (await col.countDocuments({ role: "admin" })) <= 1) throw new LastAdminError();

  await col.deleteOne({ _id });
  await db.collection("tokens").deleteMany({ userId: _id });
  return { photo: doc.photo };
}
