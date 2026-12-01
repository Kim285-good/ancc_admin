import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/mongodb";
import { verifyPassword } from "./password";

/**
 * 관리자 확인 (collection: users — 홈페이지 ancc 와 같은 컬렉션)
 * 문서 구조는 ancc/src/lib/auth/users.ts 의 UserDoc 을 따르며, 여기서는 필요한 필드만 읽습니다.
 */
type UserDoc = {
  name: string;
  email?: string;
  passwordHash?: string;
  role: "member" | "admin";
  accounts?: { provider: string; providerAccountId: string }[];
};

export type AdminUser = { id: string; name: string; email?: string };

const users = async () => (await getDb()).collection<UserDoc>("users");

const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

/** 이메일/비밀번호가 맞고 관리자인 경우에만 사용자를 돌려줍니다. */
export async function verifyAdmin(email: string, password: string): Promise<AdminUser | null> {
  const col = await users();
  const doc = await col.findOne({ email: email.trim().toLowerCase() });
  // 사용자가 없을 때도 같은 시간이 걸리도록 더미 검증을 수행 (이메일 존재 여부 노출 방지)
  const ok = await verifyPassword(password, doc?.passwordHash ?? DUMMY_HASH);
  if (!doc?.passwordHash || !ok || doc.role !== "admin") return null;

  await col.updateOne({ _id: doc._id }, { $set: { lastLoginAt: new Date() } });
  return { id: doc._id.toHexString(), name: doc.name, ...(doc.email && { email: doc.email }) };
}

/** 소셜 계정과 연결된 관리자를 찾습니다. (연결은 홈페이지 회원가입 때 만들어집니다) */
export async function findAdminByAccount(provider: string, providerAccountId: string): Promise<AdminUser | null> {
  const col = await users();
  const doc = await col.findOne({ accounts: { $elemMatch: { provider, providerAccountId } }, role: "admin" });
  if (!doc) return null;
  await col.updateOne({ _id: doc._id }, { $set: { lastLoginAt: new Date() } });
  return { id: doc._id.toHexString(), name: doc.name, ...(doc.email && { email: doc.email }) };
}

/** 세션의 사용자가 지금도 관리자인지 DB에서 확인합니다. (관리자 해제 시 바로 반영되도록) */
export async function findAdminById(id: string): Promise<AdminUser | null> {
  if (!ObjectId.isValid(id)) return null;
  const doc = await (await users()).findOne({ _id: new ObjectId(id), role: "admin" });
  if (!doc) return null;
  return { id: doc._id.toHexString(), name: doc.name, ...(doc.email && { email: doc.email }) };
}
