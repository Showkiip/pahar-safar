"use client";

import { useState } from "react";
import { MAX_TAGS } from "@/lib/categories";
import { t } from "@/lib/strings";
import { FieldError, RowFrame } from "./form";

const w = t.wizard;

export function TagInput({ name, initial }: { name: string; initial: string[] }) {
  const [tags, setTags] = useState(initial);
  const [draft, setDraft] = useState("");

  function commit(parts: string[]) {
    const clean = parts.map((p) => p.trim().toLowerCase()).filter(Boolean);
    setTags((current) => [...new Set([...current, ...clean])].slice(0, MAX_TAGS));
  }

  const full = tags.length >= MAX_TAGS;

  return (
    <RowFrame name={name} label={w.tags} hint={w.tagsHint} mark="required">
      <p className="text-base font-semibold">{w.tagsTitle}</p>
      <p className="mb-3 mt-1 text-sm text-muted">{w.tagsIntro}</p>
      <input type="hidden" name={name} value={[...tags, draft].join(",")} />
      <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white p-2 shadow-sm focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
        {tags.map((tag) => (
          <span key={tag} className="flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1 text-sm font-medium text-accent-dark">
            {tag}
            <button type="button" aria-label={w.removeTag(tag)} onClick={() => setTags(tags.filter((x) => x !== tag))} className="flex h-8 w-8 items-center justify-center rounded-full text-base hover:bg-white/70">
              ×
            </button>
          </span>
        ))}
        <input
          id={name}
          data-field={name}
          value={draft}
          disabled={full}
          placeholder={full ? "" : w.tagPlaceholder}
          maxLength={30}
          className="min-w-40 flex-1 bg-transparent px-1 py-1 text-base outline-none lg:text-sm"
          onChange={(event) => {
            const value = event.target.value.replace(/[^\p{L}\p{N} ,]/gu, "");
            if (!value.includes(",")) return setDraft(value);
            const parts = value.split(",");
            commit(parts.slice(0, -1));
            setDraft(parts[parts.length - 1]);
          }}
          onBlur={() => {
            commit([draft]);
            setDraft("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit([draft]);
              setDraft("");
            } else if (event.key === "Backspace" && !draft) {
              setTags(tags.slice(0, -1));
            }
          }}
        />
      </div>
      <p className="mt-2 text-xs text-muted">{w.tagsRule}</p>
      <FieldError name={name} />
    </RowFrame>
  );
}
