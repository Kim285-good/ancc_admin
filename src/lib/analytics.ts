import "server-only";
import { createSign } from "node:crypto";

/**
 * 홈페이지 방문 통계 (Google Analytics Data API 직접 호출)
 * .env 의 GA_PROPERTY_ID / GA_CLIENT_EMAIL / GA_PRIVATE_KEY 가 필요합니다. (README 의 "방문 통계" 참고)
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function isAnalyticsConfigured() {
  return Boolean(process.env.GA_PROPERTY_ID && process.env.GA_CLIENT_EMAIL && process.env.GA_PRIVATE_KEY);
}

let cachedToken: { value: string; expiresAt: number } | undefined;

/** 서비스 계정 키로 서명한 JWT 를 액세스 토큰(1시간)으로 바꿉니다. */
async function accessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: process.env.GA_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/analytics.readonly",
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`;
  const privateKey = process.env.GA_PRIVATE_KEY!.replaceAll("\\n", "\n");
  const signature = createSign("RSA-SHA256").update(unsigned).sign(privateKey, "base64url");

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`토큰 발급 ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, expiresAt: Date.now() + (json.expires_in - 60) * 1000 };
  return json.access_token;
}

type Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };

const DAY = 24 * 60 * 60 * 1000;

/** n일 전 날짜 "2026-12-13" (한국 시간) */
function daysAgo(n: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(Date.now() - n * DAY));
}

export type Totals = { visitors: number; sessions: number; views: number; avgSeconds: number };
export type DailyVisit = { date: string; visitors: number; views: number };
export type RankItem = { name: string; count: number };
export type VisitReport = {
  current: Totals;
  previous: Totals;
  daily: DailyVisit[];
  pages: RankItem[];
  channels: RankItem[];
  devices: RankItem[];
};

/** 어제까지 days일 동안의 통계와, 바로 앞 같은 기간의 합계 */
export async function getVisitReport(days: number): Promise<VisitReport> {
  const current = { startDate: daysAgo(days), endDate: daysAgo(1), name: "current" };
  const previous = { startDate: daysAgo(days * 2), endDate: daysAgo(days + 1), name: "previous" };

  const ranking = (dimension: string, metric: string, limit: number) => ({
    dateRanges: [current],
    dimensions: [{ name: dimension }],
    metrics: [{ name: metric }],
    orderBys: [{ metric: { metricName: metric }, desc: true }],
    limit,
  });

  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(process.env.GA_PROPERTY_ID!)}:batchRunReports`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [
          {
            dateRanges: [current, previous],
            metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }, { name: "averageSessionDuration" }],
          },
          {
            dateRanges: [current],
            dimensions: [{ name: "date" }],
            metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
          },
          ranking("pagePath", "screenPageViews", 10),
          ranking("sessionDefaultChannelGroup", "sessions", 8),
          ranking("deviceCategory", "activeUsers", 5),
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    },
  );
  if (!res.ok) throw new Error(`보고서 조회 ${res.status} ${await res.text()}`);

  const { reports } = (await res.json()) as { reports: { rows?: Row[] }[] };
  const [totals, daily, pages, channels, devices] = reports.map((r) => r.rows ?? []);
  const dimension = (row: Row) => row.dimensionValues?.[0]?.value ?? "";
  const metric = (row: Row | undefined, i: number) => Number(row?.metricValues?.[i]?.value ?? 0);

  // 기간이 둘이면 GA 가 기간 이름을 dimension 으로 붙여 줍니다. 방문이 없던 기간은 행이 없습니다.
  const toTotals = (name: string): Totals => {
    const row = totals.find((r) => dimension(r) === name);
    return { visitors: metric(row, 0), sessions: metric(row, 1), views: metric(row, 2), avgSeconds: metric(row, 3) };
  };
  const toRanking = (rows: Row[]) => rows.map((r) => ({ name: dimension(r), count: metric(r, 0) }));
  const byDate = new Map(daily.map((r) => [dimension(r), r]));

  return {
    current: toTotals("current"),
    previous: toTotals("previous"),
    // 방문이 없던 날은 응답에 빠져 있으므로 0으로 채웁니다.
    daily: Array.from({ length: days }, (_, i) => {
      const date = daysAgo(days - i);
      const row = byDate.get(date.replaceAll("-", ""));
      return { date, visitors: metric(row, 0), views: metric(row, 1) };
    }),
    pages: toRanking(pages),
    channels: toRanking(channels),
    devices: toRanking(devices),
  };
}
