"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { CONSULT_STATUS, deleteConsultation, updateConsultation, type ConsultStatus } from "@/lib/consultations";

/** 상태·메모 저장. 레이아웃의 권한 확인은 Server Action 에 적용되지 않으므로 맨 앞에서 확인합니다. */
export async function saveConsultation(id: string, form: FormData) {
  await requireAdmin();
  const status = String(form.get("status") ?? "");
  const adminMemo = String(form.get("adminMemo") ?? "").trim().slice(0, 500);
  if (!(status in CONSULT_STATUS)) return;
  await updateConsultation(id, { status: status as ConsultStatus, adminMemo });
  revalidatePath("/consultations");
}

export async function removeConsultation(id: string) {
  await requireAdmin();
  await deleteConsultation(id);
  revalidatePath("/consultations");
}
