import "server-only";
import sanitizeHtml from "sanitize-html";

/**
 * 공지 본문(서식 있는 HTML) 안전 필터.
 * ※ 홈페이지 ancc/src/lib/rich-text.ts 와 같은 규칙입니다. 한쪽을 고치면 다른 쪽도 맞춰 주세요.
 *
 * 허용: 문단·제목·목록·인용·굵게/기울임/밑줄/취소선·링크·사진(우리 Cloudinary 계정만)
 *       글자 색·크기·글꼴, 문단 정렬
 */
const cloud = () => process.env.CLOUDINARY_CLOUD_NAME ?? "";

export function sanitizeRichText(html: string) {
  const imagePrefix = `https://res.cloudinary.com/${cloud()}/image/upload/`;
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "h2", "h3", "strong", "em", "u", "s", "ul", "ol", "li", "blockquote", "a", "img", "span", "hr"],
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"], span: ["style"], p: ["style"], h2: ["style"], h3: ["style"] },
    allowedSchemes: ["https", "http", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"] },
    allowedStyles: {
      span: {
        color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
        "font-size": [/^\d{1,2}(\.\d+)?px$/],
        "font-family": [/^[\w\s,'"가-힣-]{1,120}$/],
      },
      p: { "text-align": [/^(left|right|center|justify)$/] },
      h2: { "text-align": [/^(left|right|center|justify)$/] },
      h3: { "text-align": [/^(left|right|center|justify)$/] },
    },
    // 사진은 우리 계정에 올린 것만 남깁니다.
    exclusiveFilter: (frame) => frame.tag === "img" && !String(frame.attribs.src ?? "").startsWith(imagePrefix),
    transformTags: { a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }) },
  });
}

/** 태그를 뺀 글자만 (목록 미리보기·빈 글 확인용) */
export function toPlainText(html: string) {
  return sanitizeHtml(html.replace(/<\/(p|h2|h3|li|blockquote)>|<br\s*\/?>/gi, "$&\n"), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** 예전 일반 글(줄바꿈 = 문단) → HTML */
export function textToHtml(text: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .split("\n")
    .map((line) => `<p>${esc(line) || "<br>"}</p>`)
    .join("");
}

/** 본문에 들어간 우리 Cloudinary 사진의 publicId 목록 (삭제 정리용) */
export function imagePublicIds(html: string, folder: string) {
  const re = new RegExp(`/image/upload/(?:[^/"]+/)*?(${folder.replace(/[/]/g, "\\/")}/[\\w-]+)\\.[a-z0-9]+`, "gi");
  return [...new Set([...html.matchAll(re)].map((m) => m[1]))];
}
