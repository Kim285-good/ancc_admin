/** 언론보도 — 서버와 브라우저에서 함께 쓰는 타입 */

/** 사진을 카드에 맞추는 방법 (홈페이지 ancc/src/config/press.ts 의 fit 과 같은 값, cover 는 저장하지 않음) */
export const PRESS_FITS = [
  { value: "cover", label: "꽉 채우기" },
  { value: "top", label: "위쪽에 맞춰 채우기" },
  { value: "contain", label: "사진 전체 보이기 (포스터 · 책 표지)" },
] as const;
export type PressFit = (typeof PRESS_FITS)[number]["value"];

export const fitClass: Record<PressFit, string> = { cover: "object-cover", top: "object-cover object-top", contain: "object-contain" };

export type PressValues = {
  url: string;
  title: string;
  source: string;
  date: string;
  /** 사진 주소. 저장할 때 Cloudinary 로 옮깁니다. 비어 있으면 사진 없음 */
  photo: string;
  photoPublicId: string;
  fit: PressFit;
  featured: boolean;
};

export type PressFormState =
  | { values: PressValues; errors?: Partial<Record<"url" | "title" | "source" | "date" | "photo", string>>; message?: string; saved?: boolean }
  | undefined;

export type ImportedArticle = Pick<PressValues, "url" | "title" | "source" | "date" | "photo">;
