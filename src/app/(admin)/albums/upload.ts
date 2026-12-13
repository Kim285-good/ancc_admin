import type { UploadTicket } from "@/lib/cloudinary";
import type { UploadedPhoto } from "./actions";

/** 브라우저에서 Cloudinary 로 사진을 올리는 공용 코드 (사진첩 등록 / 편집) */

/** Cloudinary 무료 요금제의 이미지 한 장 최대 크기 */
const MAX_BYTES = 10 * 1024 * 1024;
/** 동시에 올리는 장수 */
const CONCURRENCY = 3;

/** 올릴 수 없는 파일이면 그 이유 */
export function rejectReason(file: File) {
  if (file.type && !file.type.startsWith("image/")) return "이미지 아님";
  if (file.size > MAX_BYTES) return "10MB 초과";
  return null;
}

/** 몇 장씩 나눠 동시에 올리고, 한 장이 끝날 때마다 onEach 를 부릅니다. (실패하면 photo 는 null) */
export async function uploadAll(
  ticket: UploadTicket,
  files: File[],
  onEach: (index: number, photo: UploadedPhoto | null) => void,
  signal?: AbortSignal,
) {
  let next = 0;
  async function worker() {
    while (next < files.length && !signal?.aborted) {
      const index = next++;
      let photo: UploadedPhoto | null = null;
      try {
        const body = new FormData();
        for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
        body.append("file", files[index]);
        const res = await fetch(ticket.url, { method: "POST", body, signal });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? res.statusText);
        photo = { url: json.secure_url, publicId: json.public_id, width: json.width, height: json.height };
      } catch (err) {
        if (signal?.aborted) return;
        console.error(err);
      }
      onEach(index, photo);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));
}
