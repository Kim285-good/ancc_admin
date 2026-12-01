import "server-only";
import { MongoClient, type Db } from "mongodb";

/**
 * MongoDB 연결.
 * .env 에 MONGODB_URI 가 있으면 DB를, 없으면 예시 데이터(mock)를 사용합니다.
 *
 * 개발 중 코드가 다시 로드되어도 연결이 계속 늘어나지 않도록
 * 클라이언트를 globalThis 에 한 번만 만들어 재사용합니다.
 */

const globalForMongo = globalThis as unknown as {
  _mongoClientPromise?: Promise<MongoClient>;
};

export function isDbConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI 환경 변수가 설정되지 않았습니다. .env 를 확인하세요.");

  globalForMongo._mongoClientPromise ??= new MongoClient(uri).connect();
  const client = await globalForMongo._mongoClientPromise;
  return client.db(process.env.MONGODB_DB || "ancc");
}
