import "server-only";

/**
 * 홈페이지(ancc)는 콘텐츠를 캐시해 두므로, 관리자 페이지에서 내용을 바꾼 뒤 캐시를 비우도록 알립니다.
 * (ancc/src/app/api/revalidate/route.ts)
 *
 * 알림이 실패해도 저장은 이미 끝났으므로 오류는 기록만 합니다. 이 경우 캐시가 만료되면(수 시간 내) 반영됩니다.
 */
export async function revalidateSite(tag: "sermons" | "notices" | "bulletins" | "albums" | "settings") {
  const siteUrl = process.env.SITE_URL;
  const secret = process.env.REVALIDATE_SECRET;
  if (!siteUrl || !secret) {
    console.warn("[revalidate] SITE_URL / REVALIDATE_SECRET 이 없어 홈페이지 캐시를 비우지 못했습니다.");
    return;
  }
  try {
    const res = await fetch(new URL("/api/revalidate", siteUrl), {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ tag }),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  } catch (err) {
    console.error("[revalidate] 홈페이지 캐시 비우기 실패", tag, err);
  }
}
