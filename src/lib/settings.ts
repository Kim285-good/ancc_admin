import "server-only";
import { getDb } from "@/lib/db/mongodb";

/**
 * 사이트 설정 (collection: settings, 문서 하나 _id: "site" — 홈페이지 ancc 와 같은 컬렉션)
 * 홈페이지는 ancc/src/lib/data/index.ts 의 getSiteSettings 로 읽습니다.
 */
export type SiteSettings = {
  /** 설교 메뉴를 누르면 이동할 주소 (유튜브 채널·재생목록 등). 비우면 홈페이지 설교 목록 */
  sermonsUrl?: string;
};

type SettingsDoc = { _id: string; updatedAt?: Date } & SiteSettings;

const settings = async () => (await getDb()).collection<SettingsDoc>("settings");

export async function getSettings(): Promise<SiteSettings> {
  const doc = await (await settings()).findOne({ _id: "site" });
  return { sermonsUrl: doc?.sermonsUrl ?? "" };
}

export async function updateSettings(input: SiteSettings) {
  await (await settings()).updateOne({ _id: "site" }, { $set: { ...input, updatedAt: new Date() } }, { upsert: true });
}
