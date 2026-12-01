import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "@/auth";
import { isDbConfigured } from "@/lib/db/mongodb";
import { findAdminById } from "./users";

/**
 * 현재 요청이 관리자인지 확인하고, 아니면 /login 으로 보냅니다.
 *
 * (admin) 레이아웃이 페이지를 보호하지만, Server Action 은 레이아웃을 거치지 않고 바로 호출될 수 있으므로
 * 데이터를 바꾸는 Server Action 에서도 반드시 맨 앞에서 호출하세요.
 */
export const requireAdmin = cache(async () => {
  // 세션 쿠키를 읽으므로 미리 렌더링하지 않고 요청 시점에만 실행합니다.
  await connection();
  if (!isDbConfigured()) redirect("/login?error=NoDatabase");

  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const admin = await findAdminById(session.user.id);
  if (!admin) redirect("/login?error=NotAdmin");
  return admin;
});
