"use client";

import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRef, useState, type ReactNode } from "react";
import { confirmNoticeImage, getNoticeUploadTicket } from "./actions";

/** 글꼴 — 기본(Pretendard) 외에는 기기에 있는 글꼴을 씁니다 */
const FONTS = [
  { label: "기본 글꼴", value: "" },
  { label: "명조", value: "'Nanum Myeongjo', AppleMyungjo, Batang, serif" },
  { label: "고딕", value: "'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif" },
];
const SIZES = [
  { label: "작게", value: "14px" },
  { label: "보통", value: "" },
  { label: "크게", value: "21px" },
  { label: "아주 크게", value: "28px" },
];
const COLORS = [
  { label: "기본", value: "" },
  { label: "회색", value: "#6e6e73" },
  { label: "파랑", value: "#0066cc" },
  { label: "빨강", value: "#d70015" },
  { label: "주황", value: "#c93400" },
  { label: "초록", value: "#248a3d" },
  { label: "보라", value: "#8944ab" },
];

/**
 * 공지 본문 서식 편집기.
 * 작성한 내용은 숨은 입력칸(name)에 HTML 로 담겨 폼과 함께 저장됩니다. (서버에서 다시 안전하게 걸러냄)
 */
export function RichTextEditor({ name, defaultValue, invalid, describedBy }: { name: string; defaultValue: string; invalid?: boolean; describedBy?: string }) {
  const [html, setHtml] = useState(defaultValue);
  const editor = useEditor({
    immediatelyRender: false, // 서버 렌더링과 어긋나지 않도록 브라우저에서만 그립니다
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true } }),
      TextStyle,
      Color,
      FontSize,
      FontFamily,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
    ],
    content: defaultValue,
    editorProps: {
      attributes: {
        class: "rich-editor min-h-72 px-4 py-3 outline-none",
        "aria-label": "공지 내용",
        ...(invalid && { "aria-invalid": "true" }),
        ...(describedBy && { "aria-describedby": describedBy }),
      },
    },
    onUpdate: ({ editor }) => setHtml(editor.isEmpty ? "" : editor.getHTML()),
  });

  return (
    <div className={`mt-2 overflow-hidden rounded-xl border bg-white focus-within:border-accent-focus focus-within:ring-2 focus-within:ring-accent-focus/20 ${invalid ? "border-red-600" : "border-line"}`}>
      {editor ? <Toolbar editor={editor} /> : <div className="h-[46px] border-b border-line bg-surface" />}
      <EditorContent editor={editor} />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  // 커서 위치의 서식 상태 (버튼 눌림 표시용)
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      align: (["center", "right"] as const).find((a) => e.isActive({ textAlign: a })) ?? "left",
      font: (e.getAttributes("textStyle").fontFamily as string | undefined) ?? "",
      size: (e.getAttributes("textStyle").fontSize as string | undefined) ?? "",
      color: (e.getAttributes("textStyle").color as string | undefined) ?? "",
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label="글자 서식" className="flex flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5">
      <Select label="글꼴" value={s.font} options={FONTS} onChange={(v) => (v ? chain().setFontFamily(v).run() : chain().unsetFontFamily().run())} />
      <Select label="글자 크기" value={s.size} options={SIZES} onChange={(v) => (v ? chain().setFontSize(v).run() : chain().unsetFontSize().run())} />
      <ColorPicker value={s.color} onChange={(v) => (v ? chain().setColor(v).run() : chain().unsetColor().run())} />
      <Divider />
      <Btn label="굵게" active={s.bold} onClick={() => chain().toggleBold().run()}>
        <b>B</b>
      </Btn>
      <Btn label="기울임" active={s.italic} onClick={() => chain().toggleItalic().run()}>
        <i className="font-serif">I</i>
      </Btn>
      <Btn label="밑줄" active={s.underline} onClick={() => chain().toggleUnderline().run()}>
        <u>U</u>
      </Btn>
      <Btn label="취소선" active={s.strike} onClick={() => chain().toggleStrike().run()}>
        <s>S</s>
      </Btn>
      <Divider />
      <Btn label="큰 제목" active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
        제목
      </Btn>
      <Btn label="작은 제목" active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
        소제목
      </Btn>
      <Divider />
      <Btn label="글머리 목록" active={s.bullet} onClick={() => chain().toggleBulletList().run()}>
        <Icon d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
      </Btn>
      <Btn label="번호 목록" active={s.ordered} onClick={() => chain().toggleOrderedList().run()}>
        <Icon d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 9h2M4 14.5c.5-.7 2-.7 2 .3 0 .8-2 1.7-2 2.7h2" />
      </Btn>
      <Btn label="인용" active={s.quote} onClick={() => chain().toggleBlockquote().run()}>
        <Icon d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6" />
      </Btn>
      <Divider />
      {(["left", "center", "right"] as const).map((a) => (
        <Btn key={a} label={{ left: "왼쪽 정렬", center: "가운데 정렬", right: "오른쪽 정렬" }[a]} active={s.align === a} onClick={() => chain().setTextAlign(a).run()}>
          <Icon d={{ left: "M4 6h16M4 12h10M4 18h14", center: "M4 6h16M7 12h10M5 18h14", right: "M4 6h16M10 12h10M6 18h14" }[a]} />
        </Btn>
      ))}
      <Divider />
      <Btn
        label={s.link ? "링크 빼기" : "링크 넣기"}
        active={s.link}
        onClick={() => {
          if (s.link) return chain().unsetLink().run();
          const url = prompt("연결할 주소를 입력하세요 (https://…)");
          if (url && /^(https?:\/\/|mailto:|tel:)/.test(url.trim())) chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
          else if (url) alert("https:// 로 시작하는 주소를 입력해 주세요.");
        }}
      >
        <Icon d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
      </Btn>
      <ImageButton editor={editor} />
      <Divider />
      <Btn label="되돌리기" disabled={!s.canUndo} onClick={() => chain().undo().run()}>
        <Icon d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
      </Btn>
      <Btn label="다시 하기" disabled={!s.canRedo} onClick={() => chain().redo().run()}>
        <Icon d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
      </Btn>
    </div>
  );
}

/** 사진 넣기: 브라우저에서 Cloudinary 로 바로 올린 뒤 커서 위치에 넣습니다 */
function ImageButton({ editor }: { editor: Editor }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList) {
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        if (file.size > 20 * 1024 * 1024) {
          alert(`${file.name}: 20MB 이하 사진만 올릴 수 있습니다.`);
          continue;
        }
        const ticket = await getNoticeUploadTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const body = new FormData();
        for (const [k, v] of Object.entries(ticket.fields)) body.append(k, v);
        body.append("file", file);
        const res = await fetch(ticket.url, { method: "POST", body });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "업로드 실패");
        const confirmed = await confirmNoticeImage(json.secure_url, json.public_id);
        if ("error" in confirmed) throw new Error(confirmed.error);
        editor.chain().focus().setImage({ src: confirmed.src, alt: file.name.replace(/\.[^.]+$/, "") }).run();
      }
    } catch (err) {
      alert(`사진을 올리지 못했습니다. ${err instanceof Error ? err.message : ""}`);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <Btn label={busy ? "사진 올리는 중" : "사진 넣기"} disabled={busy} onClick={() => fileRef.current?.click()}>
        {busy ? <span className="text-xs">올리는 중…</span> : <Icon d="M4 6h16v12H4zM4 15l4-4 4 4 3-3 5 5M15 9.5h.01" />}
      </Btn>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files?.length && upload(e.target.files)} />
    </>
  );
}

function Btn({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // 편집 중인 선택 영역이 풀리지 않게
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm ${active ? "bg-accent-soft text-accent" : "text-ink-80 hover:bg-white"} disabled:opacity-35`}
    >
      {children}
    </button>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: { label: string; value: string }[]; onChange: (v: string) => void }) {
  return (
    <select aria-label={label} title={label} value={options.some((o) => o.value === value) ? value : ""} onChange={(e) => onChange(e.target.value)} className="h-8 rounded-lg border border-line bg-white px-2 text-sm">
      {options.map((o) => (
        <option key={o.label} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label="글자 색" className="flex items-center gap-1 px-1">
      {COLORS.map((c) => (
        <button
          key={c.label}
          type="button"
          title={`글자 색: ${c.label}`}
          aria-label={`글자 색: ${c.label}`}
          aria-pressed={value.toLowerCase() === c.value}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(c.value)}
          className={`size-5 rounded-full ring-offset-1 ${value.toLowerCase() === c.value ? "ring-2 ring-accent" : "ring-1 ring-line"}`}
          style={{ background: c.value || "#1d1d1f" }}
        />
      ))}
    </div>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-line" />;
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
