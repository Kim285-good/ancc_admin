"use client";

import { useState } from "react";
import type { DailyVisit } from "@/lib/analytics";

const shortDate = (date: string) => date.slice(5).replace("-", ".");

/** 눈금 최댓값: 1·2·5 × 10ⁿ 중 값을 담는 가장 작은 수 (가운데 눈금이 정수가 되도록 2 이상) */
function niceMax(value: number) {
  if (value <= 2) return 2;
  const unit = 10 ** Math.floor(Math.log10(value));
  const max = [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= value)!;
  return max === 5 ? 6 : max;
}

/** 날짜별 방문자 수 막대그래프. 막대에 마우스를 올리거나 누르면 그날의 수치를 보여줍니다. */
export function DailyChart({ daily }: { daily: DailyVisit[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...daily.map((d) => d.visitors)));
  const selected = active === null ? undefined : daily[active];

  return (
    <div>
      <div className="flex gap-3">
        <div aria-hidden className="flex h-52 flex-col justify-between text-right text-xs leading-none text-muted tabular-nums">
          {[max, max / 2, 0].map((n) => (
            <span key={n}>{n.toLocaleString("ko-KR")}</span>
          ))}
        </div>
        <div className="relative my-1.5 h-49 min-w-0 flex-1" onPointerLeave={() => setActive(null)}>
          <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2].map((n) => (
              <div key={n} className="h-px bg-line" />
            ))}
          </div>
          <div role="img" aria-label="날짜별 방문자 수 막대그래프. 수치는 아래 표에서 볼 수 있습니다." className="absolute inset-0 flex">
            {daily.map((d, i) => (
              <div
                key={d.date}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
              >
                <div
                  className={`w-full max-w-6 rounded-t-[4px] ${active === i ? "bg-ink" : "bg-accent"}`}
                  style={{ height: `${(d.visitors / max) * 100}%` }}
                />
              </div>
            ))}
          </div>
          {selected && active !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-white px-3 py-2 text-sm whitespace-nowrap"
              style={active < daily.length / 2 ? { left: `${((active + 1) / daily.length) * 100}%` } : { right: `${(1 - active / daily.length) * 100}%` }}
            >
              <p className="text-muted tabular-nums">{selected.date.replaceAll("-", ".")}</p>
              <p className="font-semibold tabular-nums">방문자 {selected.visitors.toLocaleString("ko-KR")}명</p>
              <p className="tabular-nums">페이지 조회 {selected.views.toLocaleString("ko-KR")}회</p>
            </div>
          )}
        </div>
      </div>
      <div aria-hidden className="mt-1 flex justify-between pl-8 text-xs text-muted tabular-nums">
        {[0, Math.floor((daily.length - 1) / 2), daily.length - 1].map((i) => (
          <span key={i}>{shortDate(daily[i].date)}</span>
        ))}
      </div>

      <details className="mt-5 text-sm">
        <summary className="cursor-pointer text-accent">표로 보기</summary>
        <div className="mt-3 max-h-72 overflow-y-auto">
          <table className="w-full text-right tabular-nums">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 text-left font-normal">날짜</th>
                <th scope="col" className="py-2 font-normal">방문자</th>
                <th scope="col" className="py-2 font-normal">페이지 조회</th>
              </tr>
            </thead>
            <tbody>
              {daily.toReversed().map((d) => (
                <tr key={d.date} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 text-left font-normal">{d.date.replaceAll("-", ".")}</th>
                  <td>{d.visitors.toLocaleString("ko-KR")}</td>
                  <td>{d.views.toLocaleString("ko-KR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
