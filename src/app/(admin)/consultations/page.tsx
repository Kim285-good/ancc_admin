import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Card, inputClass, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/require-admin";
import { CONSULT_STATUS, listConsultations, type ConsultStatus } from "@/lib/consultations";
import { formatDateTime } from "@/lib/format";
import { saveConsultation } from "./actions";
import { DeleteConsultationButton } from "./DeleteConsultationButton";

export const metadata: Metadata = { title: "상담 예약" };

const tone: Record<ConsultStatus, string> = {
  new: "bg-accent text-white",
  contacted: "bg-accent-soft text-accent",
  done: "bg-surface text-ink-80",
  canceled: "bg-surface text-faint line-through",
};

export default async function ConsultationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const { items, counts } = await listConsultations(status);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  const tabs = [{ key: "", label: "전체", n: total }, ...Object.entries(CONSULT_STATUS).map(([key, label]) => ({ key, label, n: counts[key as ConsultStatus] ?? 0 }))];

  return (
    <>
      <PageHeader title="상담 예약" />
      <p className="mt-2 text-sm text-muted">홈페이지 부설기관 페이지에서 들어온 상담 신청입니다. 전화로 일정을 확정한 뒤 상태를 바꿔 주세요.</p>

      <nav aria-label="상태" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/consultations?status=${t.key}` : "/consultations"}
            aria-current={status === t.key ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm ${status === t.key ? "bg-ink text-white" : "bg-white text-ink-80 ring-1 ring-line hover:ring-ink/30"}`}
          >
            {t.label} <span className="tabular-nums opacity-70">{t.n}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-6 space-y-4">
        {items.length === 0 ? (
          <Card>
            <p className="py-6 text-center text-sm text-muted">상담 신청이 없습니다.</p>
          </Card>
        ) : (
          items.map((c) => (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[c.status]}`}>{CONSULT_STATUS[c.status]}</span>
                    <span className="text-[21px] font-semibold">{c.parentName}</span>
                    <a href={`tel:${c.phone}`} className="text-accent tabular-nums hover:underline">
                      {c.phone}
                    </a>
                  </p>
                  <p className="mt-2 text-sm text-muted">신청 {formatDateTime(c.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted">희망 일시</p>
                  <p className="font-semibold tabular-nums">
                    {c.preferredDate.replaceAll("-", ".")} · {c.preferredTime}
                  </p>
                </div>
              </div>

              <dl className="mt-5 grid gap-x-8 gap-y-3 border-t border-line pt-5 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted">관심 과정</dt>
                  <dd className="mt-0.5">{c.program}</dd>
                </div>
                <div>
                  <dt className="text-muted">자녀</dt>
                  <dd className="mt-0.5">
                    {c.childName || "-"}
                    {c.childBirthDate && <span className="ml-1 text-muted tabular-nums">({c.childBirthDate.replaceAll("-", ".")})</span>}
                  </dd>
                </div>
                <div className="sm:col-span-3">
                  <dt className="text-muted">문의 내용</dt>
                  <dd className="mt-0.5 whitespace-pre-line">{c.message || "-"}</dd>
                </div>
              </dl>

              <form action={saveConsultation.bind(null, c.id)} className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-5">
                <div>
                  <label htmlFor={`s-${c.id}`} className="block text-xs font-semibold text-muted">
                    상태
                  </label>
                  <select id={`s-${c.id}`} name="status" defaultValue={c.status} className={`${inputClass} h-11 border-line py-0 pr-10`}>
                    {Object.entries(CONSULT_STATUS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-56 flex-1">
                  <label htmlFor={`m-${c.id}`} className="block text-xs font-semibold text-muted">
                    메모 (관리자만 보임)
                  </label>
                  <input id={`m-${c.id}`} name="adminMemo" maxLength={500} defaultValue={c.adminMemo ?? ""} placeholder="예) 12/20 오전 10시 확정" className={`${inputClass} h-11 border-line py-0`} />
                </div>
                <button type="submit" className={buttonClass.primary}>
                  저장
                </button>
                <DeleteConsultationButton id={c.id} name={c.parentName} />
              </form>
            </Card>
          ))
        )}
      </div>
    </>
  );
}
