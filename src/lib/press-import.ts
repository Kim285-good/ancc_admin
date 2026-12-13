import "server-only";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import type { ImportedArticle } from "@/lib/press-shared";

/**
 * 기사 주소에서 제목 · 신문사 · 날짜 · 사진을 읽어옵니다.
 * 신문사마다 페이지가 달라 못 찾는 항목은 빈 문자열로 두고, 관리자가 직접 채웁니다.
 */

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;

/** 저장할 기사 주소로 정리합니다. 올바른 http(s) 주소가 아니면 null */
export function normalizeArticleUrl(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || u.username || u.password) return null;
  u.hash = "";
  // 많은 신문사가 쓰는 articleView.html?idxno=… 는 기사 번호만 남깁니다. (검색·공유로 붙은 값 때문에 중복 등록되지 않도록)
  const idxno = u.searchParams.get("idxno");
  if (idxno && u.pathname.endsWith("/articleView.html")) u.search = `?idxno=${encodeURIComponent(idxno)}`;
  else for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/.test(key)) u.searchParams.delete(key);
  return u.toString();
}

// ── 서버 안쪽 주소로는 요청하지 않도록 막기 ─────────────────

const privateNets = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) {
  privateNets.addSubnet(net, bits, "ipv4");
}
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

async function isPublicHost(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true });
  return addresses.length > 0 && addresses.every((a) => (a.family === 6 ? publicV6.check(a.address, "ipv6") : !privateNets.check(a.address, "ipv4")));
}

async function fetchHtml(start: string): Promise<{ html: string; url: string }> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || !(await isPublicHost(u.hostname))) throw new Error("허용하지 않는 주소");
    const res = await fetch(u, { redirect: "manual", signal, headers: { "User-Agent": "Mozilla/5.0", Accept: "text/html" } });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      url = new URL(location, u).toString();
      continue;
    }
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/html/i.test(type) || !res.body) {
      await res.body?.cancel();
      throw new Error(`HTTP ${res.status} ${type}`);
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      chunks.push(r.value);
      size += r.value.length;
      if (size > MAX_BYTES) {
        await reader.cancel(); // 너무 큰 페이지는 앞부분만 봅니다
        break;
      }
    }
    return { html: decode(Buffer.concat(chunks), type), url };
  }
  throw new Error("이동이 너무 많음");
}

/** 오래된 신문사 사이트는 EUC-KR 인 경우가 있습니다. */
function decode(bytes: Buffer, contentType: string) {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 4096).toString("latin1"))?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

// ── HTML 에서 값 찾기 ─────────────────────────────────

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—" };
const codePoint = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const text = (s: string) =>
  s
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex, dec, name) => (hex ? codePoint(parseInt(hex, 16)) : dec ? codePoint(Number(dec)) : (entities[name.toLowerCase()] ?? all)))
    .replace(/\s+/g, " ")
    .trim();

const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  return text(m?.[1] ?? m?.[2] ?? "");
};

function readMeta(html: string) {
  const found = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const key = (attr(tag, "property") || attr(tag, "name") || attr(tag, "itemprop")).toLowerCase();
    const value = attr(tag, "content");
    if (key && value && !found.has(key)) found.set(key, value);
  }
  return (...keys: string[]) => keys.map((k) => found.get(k)).find(Boolean) ?? "";
}

/** 여러 형식의 날짜 → "YYYY-MM-DD" (한국 시간) */
function toDate(value: string) {
  if (/T.*(?:Z|[+-]\d{2}:?\d{2})$/.test(value) && !Number.isNaN(Date.parse(value))) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(value));
  }
  const m = /((?:19|20)\d{2})\D{0,2}(\d{2})\D{0,2}(\d{2})/.exec(value);
  const iso = m ? `${m[1]}-${m[2]}-${m[3]}` : "";
  return iso && !Number.isNaN(Date.parse(iso)) ? iso : "";
}

/** 기사 본문의 첫 사진 → 없으면 대표 이미지(og:image, 신문사에 따라 아주 작은 크기일 수 있음) */
function findPhoto(html: string, fallback: string, base: string) {
  const start = html.search(/id=["']article-view-content-div["']|itemprop=["']articleBody["']/i);
  const body = start >= 0 ? html.slice(start).split(/<\/article>/i, 1)[0] : "";
  const candidates = [...body.matchAll(/<img\s[^>]*>/gi)].map(([tag]) => attr(tag, "data-src") || attr(tag, "src"));
  for (const src of [...candidates, fallback]) {
    if (!src || /^data:|\.(?:gif|svg)(?:$|\?)/i.test(src)) continue;
    try {
      const u = new URL(src, base);
      if (/^https?:$/.test(u.protocol)) return u.toString();
    } catch {
      // 잘못된 주소는 건너뜁니다
    }
  }
  return "";
}

export async function importArticle(articleUrl: string): Promise<ImportedArticle | null> {
  try {
    const { html, url } = await fetchHtml(articleUrl);
    const meta = readMeta(html);
    const source = meta("og:site_name") || new URL(url).hostname.replace(/^www\./, "");
    let title = meta("og:title", "twitter:title") || text(/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? "");
    // "기사 제목 - 신문사" 처럼 뒤에 붙은 신문사 이름은 뺍니다
    for (const sep of [" - ", " | ", " : ", " < "]) if (title.endsWith(sep + source)) title = title.slice(0, -(sep + source).length).trim();
    const published = meta("article:published_time", "og:article:published_time", "datepublished", "article:published", "date") || (/"datePublished"\s*:\s*"([^"]+)"/.exec(html)?.[1] ?? "");
    return { url: articleUrl, title, source, date: toDate(published), photo: findPhoto(html, meta("og:image", "twitter:image"), url) };
  } catch (err) {
    console.error("[press] 기사를 불러오지 못했습니다.", articleUrl, err);
    return null;
  }
}
