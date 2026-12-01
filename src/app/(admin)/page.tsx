import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getDb } from "@/lib/db/mongodb";

export const metadata: Metadata = { title: "대시보드" };

/** 홈페이지(ancc)가 쓰는 컬렉션들 */
const collections = [
  { name: "users", label: "회원" },
  { name: "sermons", label: "설교" },
  { name: "notices", label: "공지" },
  { name: "bulletins", label: "주보" },
  { name: "albums", label: "사진첩" },
] as const;

export default async function DashboardPage() {
  await requireAdmin();
  const db = await getDb();
  const counts = await Promise.all(collections.map((c) => db.collection(c.name).estimatedDocumentCount()));

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">대시보드</h1>
      <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-5">
        {collections.map((c, i) => (
          <li key={c.name} className="rounded-2xl border border-line bg-white p-5">
            <p className="text-sm text-muted">{c.label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{counts[i].toLocaleString("ko-KR")}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
