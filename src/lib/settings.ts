import "server-only";
import { getDb } from "@/lib/db/mongodb";
import { SERMON_SERVICES, sermonEntries, type SermonEntries, type SermonServiceKey } from "@/lib/sermon-services";

/**
 * 사이트 설정 (collection: settings, 문서 하나 _id: "site" — 홈페이지 ancc 와 같은 컬렉션)
 * 홈페이지는 ancc/src/lib/data/index.ts 의 getSiteSettings 로 읽습니다.
 */
type SettingsDoc = {
  _id: string;
  /** 설교 다시보기에 예배별로 보여줄 영상 주소 */
  sermonLinks?: Partial<Record<SermonServiceKey, string>>;
  /** 그 영상의 설교자 · 성경봉독 */
  sermonDetails?: Partial<Record<SermonServiceKey, { preacher?: string; scripture?: string }>>;
  /** 예배별로 나누기 전의 설교 링크. sermonLinks 를 저장하기 전까지만 주일오전예배 링크로 씁니다. (홈페이지와 같은 규칙) */
  sermonsUrl?: string;
  updatedAt?: Date;
};

const settings = async () => (await getDb()).collection<SettingsDoc>("settings");

export async function getSermonEntries(): Promise<SermonEntries> {
  const doc = await (await settings()).findOne({ _id: "site" });
  const links: SettingsDoc["sermonLinks"] = doc?.sermonLinks ?? { sundayMorning: doc?.sermonsUrl };
  return sermonEntries((key) => ({
    url: links?.[key] ?? "",
    preacher: doc?.sermonDetails?.[key]?.preacher ?? "",
    scripture: doc?.sermonDetails?.[key]?.scripture ?? "",
  }));
}

export async function updateSermonEntries(entries: SermonEntries) {
  const pick = <T,>(get: (key: SermonServiceKey) => T) => Object.fromEntries(SERMON_SERVICES.map(({ key }) => [key, get(key)]));
  await (await settings()).updateOne(
    { _id: "site" },
    {
      $set: {
        sermonLinks: pick((key) => entries[key].url),
        sermonDetails: pick((key) => ({ preacher: entries[key].preacher, scripture: entries[key].scripture })),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
}
