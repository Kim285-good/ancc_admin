import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, inputClass, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { formatDate } from "@/lib/format";
import { GENDER_LABELS, getMemberStats, listMembers, METHOD_LABELS, MOKJANGS, POSITIONS } from "@/lib/members";

export const metadata: Metadata = { title: "회원 현황" };

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  await requireAdmin();
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const q = str(sp.q);
  const position = str(sp.position);
  const mokjang = str(sp.mokjang);
  const page = Number(str(sp.page)) || 1;

  const [stats, list] = await Promise.all([getMemberStats(), listMembers({ q, position, mokjang, page })]);
  const filtered = Boolean(q || position || mokjang);

  const pageHref = (p: number) => {
    const params = new URLSearchParams({ ...(q && { q }), ...(position && { position }), ...(mokjang && { mokjang }), ...(p > 1 && { page: String(p) }) });
    const s = params.toString();
    return s ? `/members?${s}` : "/members";
  };

  return (
    <>
      <PageHeader title="회원 현황" />

      {/* 요약 (항상 표시) + 분포 (펼쳐서 보기) */}
      <details className="group mt-6 rounded-2xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-8 gap-y-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <Stat label="전체 회원" value={stats.total} />
          <Stat label="최근 30일 가입" value={stats.recent30} />
          <Stat label="이메일 인증" value={stats.verified} sub={percent(stats.verified, stats.total)} />
          <Stat label="관리자" value={stats.admins} />
          <span className="ml-auto flex items-center gap-1.5 text-sm text-muted group-hover:text-ink">
            <span className="group-open:hidden">목장 · 직분 · 성별 보기</span>
            <span className="hidden group-open:inline">접기</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="transition group-open:rotate-180">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        </summary>
        <div className="grid gap-x-10 gap-y-6 border-t border-line px-5 py-5 lg:grid-cols-3">
          <Breakdown
            title="목장"
            total={stats.total}
            rows={stats.byMokjang.map((r) => ({ label: r.key || "미배정", count: r.count }))}
          />
          <Breakdown
            title="직분"
            total={stats.total}
            rows={stats.byPosition.map((r) => ({ label: r.key || "미입력", count: r.count }))}
          />
          <Breakdown
            title="성별"
            total={stats.total}
            rows={stats.byGender.map((r) => ({ label: GENDER_LABELS[r.key] ?? "미입력", count: r.count }))}
          />
        </div>
      </details>

      {/* 목록 */}
      <div className="mt-6">
        <Card>
          <form className="flex flex-wrap items-end gap-3" role="search">
            <div className="min-w-56 flex-1">
              <label htmlFor="q" className="block text-sm font-semibold">
                검색
              </label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="이름 · 이메일 · 연락처 · 차량 번호" className={`${inputClass} h-11 border-line py-0`} />
            </div>
            <div>
              <label htmlFor="mokjang" className="block text-sm font-semibold">
                목장
              </label>
              <select id="mokjang" name="mokjang" defaultValue={mokjang} className={`${inputClass} h-11 border-line py-0 pr-10`}>
                <option value="">전체</option>
                {MOKJANGS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
                <option value="none">미배정</option>
              </select>
            </div>
            <div>
              <label htmlFor="position" className="block text-sm font-semibold">
                직분
              </label>
              <select id="position" name="position" defaultValue={position} className={`${inputClass} h-11 border-line py-0 pr-10`}>
                <option value="">전체</option>
                {POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
                <option value="none">미입력</option>
              </select>
            </div>
            <button type="submit" className={buttonClass.primary}>
              검색
            </button>
            {filtered && (
              <Link href="/members" className={buttonClass.secondary}>
                초기화
              </Link>
            )}
          </form>

          <p className="mt-6 text-sm text-muted">
            {filtered ? "검색 결과" : "전체"} <strong className="text-ink tabular-nums">{list.total.toLocaleString("ko-KR")}</strong>명
          </p>

          {list.members.length === 0 ? (
            <p className="mt-4 rounded-xl bg-surface p-8 text-center text-sm text-muted">{filtered ? "검색 결과 없음" : "회원 없음"}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[70rem] text-left text-sm">
                <thead className="border-y border-line bg-surface text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 font-semibold">이름</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">목장</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">직분</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">연락처</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">차량</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">이메일</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">가입 방식</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">가입일</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">최근 로그인</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.members.map((m) => (
                    <tr key={m.id} className="hover:bg-surface">
                      <td className="px-3 py-3">
                        <Link href={`/members/${m.id}`} className="font-semibold hover:underline">
                          {m.name}
                        </Link>
                        {m.role === "admin" && <Badge tone="accent">관리자</Badge>}
                      </td>
                      <td className="px-3 py-3">{m.mokjang ?? <Badge>미배정</Badge>}</td>
                      <td className="px-3 py-3">{m.position ?? <Muted />}</td>
                      <td className="px-3 py-3 tabular-nums">{m.phone ?? <Muted />}</td>
                      <td className="px-3 py-3 tabular-nums">{m.vehicles?.length ? m.vehicles.map((v) => v.plate).join(", ") : <Muted />}</td>
                      <td className="px-3 py-3">
                        {m.email ? (
                          <>
                            {m.email}
                            {m.emailVerifiedAt ? <Badge tone="accent">인증</Badge> : <Badge>미인증</Badge>}
                          </>
                        ) : (
                          <Muted />
                        )}
                      </td>
                      <td className="px-3 py-3">{m.methods.map((x) => METHOD_LABELS[x] ?? x).join(" · ") || <Muted />}</td>
                      <td className="px-3 py-3 tabular-nums">{formatDate(m.createdAt)}</td>
                      <td className="px-3 py-3 tabular-nums">{m.lastLoginAt ? formatDate(m.lastLoginAt) : <Muted />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {list.pageCount > 1 && (
            <nav aria-label="페이지" className="mt-6 flex items-center justify-center gap-2 text-sm">
              {list.page > 1 ? (
                <Link href={pageHref(list.page - 1)} className={buttonClass.secondary}>
                  ← 이전
                </Link>
              ) : (
                <span className={`${buttonClass.secondary} pointer-events-none opacity-40`}>← 이전</span>
              )}
              <span className="px-3 tabular-nums">
                {list.page} / {list.pageCount}
              </span>
              {list.page < list.pageCount ? (
                <Link href={pageHref(list.page + 1)} className={buttonClass.secondary}>
                  다음 →
                </Link>
              ) : (
                <span className={`${buttonClass.secondary} pointer-events-none opacity-40`}>다음 →</span>
              )}
            </nav>
          )}
        </Card>
      </div>
    </>
  );
}

const percent = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : undefined);

/** 요약 줄의 숫자 하나 */
function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-sm text-muted">{label}</span>
      <strong className="text-xl font-semibold tabular-nums">{value.toLocaleString("ko-KR")}</strong>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </span>
  );
}

function Breakdown({ title, rows, total }: { title: string; rows: { label: string; count: number }[]; total: number }) {
  return (
    <section>
      <h2 className="text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">데이터 없음</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between text-sm">
                <span>{r.label}</span>
                <span className="tabular-nums">
                  {r.count.toLocaleString("ko-KR")}
                  <span className="ml-1.5 text-muted">{percent(r.count, total)}</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                <div className="h-full rounded-full bg-accent" style={{ width: `${total ? (r.count / total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Badge({ children, tone }: { children: string; tone?: "accent" }) {
  return (
    <span
      className={`ml-1.5 inline-block rounded px-1.5 py-0.5 align-middle text-[11px] font-semibold ${
        tone === "accent" ? "bg-accent-soft text-accent" : "bg-surface text-muted"
      }`}
    >
      {children}
    </span>
  );
}

function Muted() {
  return <span className="text-muted">—</span>;
}
