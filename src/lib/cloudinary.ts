import "server-only";
import { createHash } from "node:crypto";

/**
 * Cloudinary (REST API 직접 호출)
 * .env 의 CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET 이 필요합니다.
 *
 * 사진은 브라우저가 Cloudinary 로 직접 올립니다. (여러 장의 큰 사진을 서버를 거쳐 보내지 않기 위함)
 * 서버는 관리자 확인 후 업로드 서명만 만들어 주고, 업로드가 끝나면 결과(url, publicId)를 받아 DB에 저장합니다.
 */

/** 업로드할 때 긴 변을 2560px 로 줄여서 저장합니다. (원본 용량 절약) */
const INCOMING_TRANSFORMATION = "c_limit,w_2560,h_2560";

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
  );
}

function config() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary 환경 변수가 설정되지 않았습니다.");
  return { cloudName, apiKey, apiSecret };
}

/** 서명: 파라미터를 이름순으로 key=value&... 로 이어 붙이고 API secret 을 붙여 SHA-1 */
function sign(params: Record<string, string>, apiSecret: string) {
  const payload = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(payload + apiSecret).digest("hex");
}

export type UploadTicket = { url: string; fields: Record<string, string> };

/** 브라우저에서 직접 업로드할 때 쓸 서명된 요청 정보 (1시간 유효) */
export function createUploadTicket(folder: string): UploadTicket {
  const { cloudName, apiKey, apiSecret } = config();
  const params = {
    folder,
    timestamp: String(Math.floor(Date.now() / 1000)),
    transformation: INCOMING_TRANSFORMATION,
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    fields: { ...params, api_key: apiKey, signature: sign(params, apiSecret) },
  };
}

/**
 * 브라우저가 보내온 업로드 결과가 우리 계정·폴더의 이미지인지 확인하고, 화면에 쓸 주소를 돌려줍니다.
 * HEIC 처럼 브라우저가 못 여는 형식은 확장자를 jpg 로 바꿔 Cloudinary 가 변환해서 주도록 합니다.
 */
export function toPhotoSrc(url: string, publicId: string, folder: string): string | null {
  const { cloudName } = config();
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!publicId.startsWith(`${folder}/`) || !url.startsWith(prefix)) return null;
  const match = url.slice(prefix.length).match(/^(?:v\d+\/)?(.+)\.([a-z0-9]+)$/i);
  if (!match || match[1] !== publicId) return null;

  const browserFriendly = ["jpg", "jpeg", "png", "webp", "gif", "avif"];
  return browserFriendly.includes(match[2].toLowerCase()) ? url : url.replace(/\.[a-z0-9]+$/i, ".jpg");
}

/** 인터넷에 있는 사진을 주소로 올립니다. (사진은 Cloudinary 가 직접 내려받음) 실패하면 null */
export async function uploadFromUrl(source: string, folder: string): Promise<{ src: string; publicId: string } | null> {
  try {
    const { url, fields } = createUploadTicket(folder);
    const body = new FormData();
    for (const [k, v] of Object.entries(fields)) body.append(k, v);
    body.append("file", source);
    const res = await fetch(url, { method: "POST", body, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    const json = (await res.json()) as { secure_url: string; public_id: string };
    const src = toPhotoSrc(json.secure_url, json.public_id, folder);
    return src ? { src, publicId: json.public_id } : null;
  } catch (err) {
    console.error("[cloudinary] 주소로 사진 올리기 실패", source, err);
    return null;
  }
}

/** 실패해도 화면 흐름을 막지 않도록 오류는 기록만 합니다. */
export async function deleteImage(publicId: string, { private: isPrivate = false } = {}) {
  try {
    const { cloudName, apiKey, apiSecret } = config();
    const params = {
      public_id: publicId,
      timestamp: String(Math.floor(Date.now() / 1000)),
      // 비공개 이미지(증명사진)는 type 을 맞춰야 지워지고, CDN 캐시도 함께 비웁니다.
      ...(isPrivate && { type: "authenticated", invalidate: "true" }),
    };
    const body = new FormData();
    for (const [k, v] of Object.entries(params)) body.append(k, v);
    body.append("api_key", apiKey);
    body.append("signature", sign(params, apiSecret));
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, { method: "POST", body });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  } catch (err) {
    console.error("[cloudinary] 이미지 삭제 실패", publicId, err);
  }
}

/** 목록 화면용 작은 썸네일 주소 (Cloudinary 이미지가 아니면 그대로) */
export function thumbnail(src: string, size = 400) {
  return src.includes("res.cloudinary.com/") && src.includes("/image/upload/")
    ? src.replace("/image/upload/", `/image/upload/c_fill,w_${size},h_${size},g_auto,f_auto,q_auto/`)
    : src;
}

/**
 * 홈페이지 회원가입 때 올린 증명사진
 * - 지금 형식: 비공개(type: authenticated) { publicId, version, format } → 서명 URL 로만 볼 수 있음
 * - 예전 형식: 공개 업로드 { url, publicId } (비공개 저장이 도입되기 전에 가입한 회원)
 */
export type PrivateImage = { publicId: string; version: number; format: string };
export type LegacyImage = { url: string; publicId: string };
export type MemberPhoto = PrivateImage | LegacyImage;

export const isLegacyPhoto = (photo: MemberPhoto): photo is LegacyImage => "url" in photo && typeof photo.url === "string";

/** 증명사진을 볼 수 있는 주소. transformation 예: "c_fill,g_face,w_300,h_400" */
export function memberPhotoUrl(photo: MemberPhoto, transformation = "") {
  if (isLegacyPhoto(photo)) {
    return transformation ? photo.url.replace("/image/upload/", `/image/upload/${transformation}/`) : photo.url;
  }
  return signedImageUrl(photo, transformation);
}

/** 증명사진 삭제 (형식에 맞는 type 으로) */
export function deleteMemberPhoto(photo: MemberPhoto) {
  return deleteImage(photo.publicId, { private: !isLegacyPhoto(photo) });
}

/**
 * 비공개 이미지를 볼 수 있는 서명 URL (ancc/src/lib/cloudinary.ts 의 signedImageUrl 과 같은 방식)
 */
function signedImageUrl(image: PrivateImage, transformation = "") {
  const { cloudName, apiSecret } = config();
  const source = `${image.publicId}.${image.format}`;
  const toSign = [transformation, source].filter(Boolean).join("/");
  const signature = createHash("sha1")
    .update(toSign + apiSecret)
    .digest("base64")
    .slice(0, 8)
    .replace(/\//g, "_")
    .replace(/\+/g, "-");
  const parts = [`s--${signature}--`, transformation, `v${image.version}`, source].filter(Boolean);
  return `https://res.cloudinary.com/${cloudName}/image/authenticated/${parts.join("/")}`;
}
