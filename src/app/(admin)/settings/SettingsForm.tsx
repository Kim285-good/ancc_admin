"use client";

import { useActionState } from "react";
import { buttonClass, FieldError, inputClass } from "@/components/ui";
import { saveSettings } from "./actions";

function isYouTube(value: string) {
  try {
    return /(^|\.)(youtube\.com|youtu\.be)$/.test(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function SettingsForm({ defaults }: { defaults: { sermonsUrl: string } }) {
  const [state, formAction, pending] = useActionState(saveSettings, undefined);
  const values = state?.values ?? defaults;

  return (
    <form key={JSON.stringify(values)} action={formAction} className="space-y-5" noValidate>
      {state?.saved && !pending && (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          저장했습니다. 홈페이지에 바로 반영됩니다.
        </p>
      )}
      <div>
        <label htmlFor="sermonsUrl" className="block text-sm font-semibold">
          설교 링크 <span className="font-normal text-muted">(선택)</span>
        </label>
        <p className="mt-1 text-sm text-muted">
          홈페이지의 ‘설교’ 메뉴를 누르면 이 주소가 새 창으로 열리고, 유튜브 영상 주소면 메인 화면 사진 아래에 썸네일로도 나옵니다. 매주 그 주 설교 영상 주소로 바꿔 주세요. 비워 두면 홈페이지 안의 설교 목록을 보여줍니다.
        </p>
        <input
          id="sermonsUrl"
          name="sermonsUrl"
          type="url"
          inputMode="url"
          defaultValue={values.sermonsUrl}
          placeholder="https://www.youtube.com/@채널이름/streams"
          aria-invalid={state?.error ? true : undefined}
          aria-describedby={state?.error ? "sermonsUrl-error" : undefined}
          className={`${inputClass} ${state?.error ? "border-red-600" : "border-line"}`}
        />
        <FieldError id="sermonsUrl-error">{state?.error}</FieldError>
        {values.sermonsUrl && !state?.error && (
          <p className="mt-2 text-sm text-muted">
            {isYouTube(values.sermonsUrl) ? "유튜브 링크입니다. " : "유튜브가 아닌 주소입니다. 맞는지 확인해 주세요. "}
            <a href={values.sermonsUrl} target="_blank" rel="noreferrer" className="text-accent hover:underline">
              새 창에서 열어보기 ↗
            </a>
          </p>
        )}
      </div>
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "저장 중…" : "저장"}
      </button>
    </form>
  );
}
