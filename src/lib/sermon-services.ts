/**
 * 설교 다시보기의 예배 구분. 홈페이지 ancc/src/config/site.ts 의 sermonServices 와 같아야 합니다.
 * key 는 DB(settings.sermonLinks)에 저장되는 이름입니다.
 */
export const SERMON_SERVICES = [
  { key: "sundayMorning", label: "주일오전예배" },
  { key: "sundayPraise", label: "주일찬양예배" },
  { key: "fridayNight", label: "금요성령집회" },
] as const;

export type SermonServiceKey = (typeof SERMON_SERVICES)[number]["key"];

/** 예배별 영상 주소 · 설교자 · 성경봉독. 넣지 않은 값은 빈 문자열 */
export type SermonEntry = { url: string; preacher: string; scripture: string };
export type SermonEntries = Record<SermonServiceKey, SermonEntry>;

/** 세 예배의 값을 한 번에 만듭니다. */
export const sermonEntries = (get: (key: SermonServiceKey) => SermonEntry): SermonEntries => ({
  sundayMorning: get("sundayMorning"),
  sundayPraise: get("sundayPraise"),
  fridayNight: get("fridayNight"),
});
