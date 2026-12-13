"use client";

import { useActionState } from "react";
import { buttonClass, FieldError, inputClass } from "@/components/ui";
import { SERMON_SERVICES, type SermonEntries } from "@/lib/sermon-services";
import { saveSettings } from "./actions";

function isYouTube(value: string) {
  try {
    return /(^|\.)(youtube\.com|youtu\.be)$/.test(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function SettingsForm({ defaults }: { defaults: SermonEntries }) {
  const [state, formAction, pending] = useActionState(saveSettings, undefined);
  const values = state?.values ?? defaults;

  return (
    <form key={JSON.stringify(values)} action={formAction} className="space-y-6" noValidate>
      {state?.saved && !pending && (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          저장했습니다. 홈페이지에 바로 반영됩니다.
        </p>
      )}
      {SERMON_SERVICES.map(({ key, label }) => {
        const { url, preacher, scripture } = values[key];
        const urlError = state?.errors?.[`${key}.url`];
        return (
          <fieldset key={key} className="space-y-4 border-t border-line pt-6 first-of-type:border-t-0 first-of-type:pt-0">
            <legend className="float-left mb-4 w-full text-[17px] font-semibold">{label}</legend>
            <div className="clear-both">
              <TextField name={`${key}.url`} label="영상 링크" type="url" defaultValue={url} placeholder="https://www.youtube.com/watch?v=..." error={urlError} />
              {url && !urlError && (
                <p className="mt-2 text-sm text-muted">
                  {isYouTube(url) ? "유튜브 링크입니다. " : "유튜브가 아닌 주소입니다. 맞는지 확인해 주세요. "}
                  <a href={url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                    새 창에서 열어보기 ↗
                  </a>
                </p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField name={`${key}.preacher`} label="설교자" defaultValue={preacher} placeholder="김대진 목사" error={state?.errors?.[`${key}.preacher`]} />
              <TextField name={`${key}.scripture`} label="성경봉독" defaultValue={scripture} placeholder="창세기 1장 1~2절" error={state?.errors?.[`${key}.scripture`]} />
            </div>
          </fieldset>
        );
      })}
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "저장 중…" : "저장"}
      </button>
    </form>
  );
}

function TextField({ name, label, type = "text", defaultValue, placeholder, error }: { name: string; label: string; type?: "text" | "url"; defaultValue: string; placeholder: string; error?: string }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-semibold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={`${inputClass} ${error ? "border-red-600" : "border-line"}`}
      />
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </div>
  );
}
