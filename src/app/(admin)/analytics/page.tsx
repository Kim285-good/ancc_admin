import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui";
import { getVisitReport, isAnalyticsConfigured, type RankItem, type VisitReport } from "@/lib/analytics";
import { requireAdmin } from "@/lib/auth/require-admin";
import { DailyChart } from "./DailyChart";

export const metadata: Metadata = { title: "방문 통계" };

const PERIODS = [7, 28, 90];

/** GA 가 영어로 주는 이름 → 화면에 보여줄 이름 (없으면 그대로) */
const CHANNELS: Record<string, string> = {
  Direct: "직접 방문",
  "Organic Search": "검색",
  "Organic Social": "소셜 미디어",
  "Organic Video": "동영상 사이트",
  Referral: "다른 사이트 링크",
  Email: "이메일",
  Unassigned: "분류 안 됨",
};
const DEVICES: Record<string, string> = { mobile: "휴대폰", desktop: "컴퓨터", tablet: "태블릿", "smart tv": "TV" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { days: param } = await searchParams;
  const days = PERIODS.find((d) => String(d) === param) ?? 28;

  return (
    <>
      <PageHeader title="방문 통계" />
      <p className="mt-2 text-sm text-muted">홈페이지 방문 기록입니다. (Google Analytics, 어제까지) 최근 하루 이틀의 수치는 나중에 조금 바뀔 수 있습니다.</p>

      {isAnalyticsConfigured() ? (
        <>
          <nav aria-label="기간" className="mt-6 flex flex-wrap gap-2">
            {PERIODS.map((d) => (
              <Link
                key={d}
                href={`/analytics?days=${d}`}
                aria-current={days === d ? "page" : undefined}
                className={`rounded-full px-4 py-1.5 text-sm ${days === d ? "bg-ink text-white" : "bg-white text-ink-80 ring-1 ring-line hover:ring-ink/30"}`}
              >
                최근 {d}일
              </Link>
            ))}
          </nav>
          <Suspense key={days} fallback={<p className="mt-6 text-sm text-muted">통계를 불러오는 중…</p>}>
            <Report days={days} />
          </Suspense>
        </>
      ) : (
        <div className="mt-6">
          <Card title="아직 연결되지 않았습니다">
            <p className="text-sm">
              서버 환경 변수 GA_PROPERTY_ID, GA_CLIENT_EMAIL, GA_PRIVATE_KEY 를 넣으면 통계가 나타납니다. 준비 방법은 README 의 “방문 통계”에 있습니다.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}

async function Report({ days }: { days: number }) {
  let report: VisitReport;
  try {
    report = await getVisitReport(days);
  } catch (err) {
    console.error("[analytics] 방문 통계 불러오기 실패", err);
    return (
      <p role="alert" className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
        통계를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요. 계속 안 되면 Google Analytics 연결 설정을 확인해 주세요.
      </p>
    );
  }

  const { current, previous } = report;
  return (
    <div className="mt-6 space-y-4">
      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="방문자" value={`${current.visitors.toLocaleString("ko-KR")}명`} now={current.visitors} before={previous.visitors} days={days} />
        <Stat label="방문 횟수" value={`${current.sessions.toLocaleString("ko-KR")}회`} now={current.sessions} before={previous.sessions} days={days} />
        <Stat label="페이지 조회" value={`${current.views.toLocaleString("ko-KR")}회`} now={current.views} before={previous.views} days={days} />
        <Stat label="평균 방문 시간" value={formatDuration(current.avgSeconds)} now={current.avgSeconds} before={previous.avgSeconds} days={days} />
      </dl>
      <Card title="날짜별 방문자">
        <DailyChart key={days} daily={report.daily} />
      </Card>
      <Card title="많이 본 페이지">
        <Ranking items={report.pages} unit="회" />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="들어온 경로">
          <Ranking items={report.channels} names={CHANNELS} unit="회" />
        </Card>
        <Card title="사용 기기">
          <Ranking items={report.devices} names={DEVICES} unit="명" />
        </Card>
      </div>
    </div>
  );
}

function formatDuration(seconds: number) {
  const total = Math.round(seconds);
  return total < 60 ? `${total}초` : `${Math.floor(total / 60)}분 ${total % 60}초`;
}

function Stat({ label, value, now, before, days }: { label: string; value: string; now: number; before: number; days: number }) {
  const change = before > 0 ? Math.round(((now - before) / before) * 100) : null;
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-[28px] leading-tight font-semibold">{value}</dd>
      <dd className="mt-1 text-xs text-muted">
        {change === null ? "이전 기록 없음" : `이전 ${days}일보다 ${change === 0 ? "변화 없음" : `${Math.abs(change)}% ${change > 0 ? "늘었음" : "줄었음"}`}`}
      </dd>
    </div>
  );
}

function Ranking({ items, names = {}, unit }: { items: RankItem[]; names?: Record<string, string>; unit: string }) {
  if (items.length === 0) return <p className="text-sm text-muted">아직 기록이 없습니다.</p>;
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ol className="space-y-3 text-sm">
      {items.map((item) => (
        <li key={item.name}>
          <div className="flex justify-between gap-4">
            <span className="min-w-0 break-all">{names[item.name] ?? item.name}</span>
            <span className="shrink-0 tabular-nums">
              {item.count.toLocaleString("ko-KR")}
              {unit}
            </span>
          </div>
          <div aria-hidden className="mt-1.5 h-1.5 rounded-r-[4px] bg-accent" style={{ width: `${(item.count / max) * 100}%` }} />
        </li>
      ))}
    </ol>
  );
}
