"use client";

import { useRef, useState } from "react";
import { t } from "@/lib/strings";
import { Field, FieldError, type FieldMark } from "./form";
import { Photo } from "./photo";

const MAX_BYTES = 5 * 1024 * 1024;
const w = t.wizard;

const tileClass = "relative block aspect-[3/2] overflow-hidden";

function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={w.removePhoto}
      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm font-bold text-ink shadow"
    >
      ×
    </button>
  );
}

function PrimaryBadge() {
  return (
    <span className="absolute bottom-0 left-0 right-0 bg-black/60 px-2 py-1 text-xs font-semibold text-white">
      ★ {w.primary}
    </span>
  );
}

function ImageIcon() {
  return (
    <svg aria-hidden="true" width="44" height="36" viewBox="0 0 44 36" fill="none" stroke="#c5c6c9" strokeWidth="2">
      <rect x="1" y="1" width="42" height="34" rx="2" />
      <circle cx="12" cy="11" r="4" />
      <path d="M3 32l13-13 9 9 7-6 10 10" />
    </svg>
  );
}

// Keeps photos chosen across several picks in the real file input, so the form
// still submits them as ordinary multipart data.
export function PhotoGallery({ name, existing, accept, max }: { name: string; existing: string[]; accept: string; max: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [kept, setKept] = useState(existing);
  const [added, setAdded] = useState<{ file: File; url: string }[]>([]);
  const [message, setMessage] = useState("");

  function sync(next: { file: File; url: string }[]) {
    setAdded(next);
    const transfer = new DataTransfer();
    next.forEach((item) => transfer.items.add(item.file));
    if (input.current) input.current.files = transfer.files;
  }

  function onPick(files: File[]) {
    const fitting = files.filter((f) => f.size <= MAX_BYTES);
    const room = max - kept.length - added.length;
    const accepted = fitting.slice(0, Math.max(0, room));
    setMessage(fitting.length < files.length ? t.upload.tooLarge : accepted.length < fitting.length ? w.errors.photosMax(max) : "");
    sync([...added, ...accepted.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  const count = kept.length + added.length;
  const full = count >= max;
  // Fills out the current row of three, as far as the limit allows.
  const blanks = Math.min(Math.max(0, max - count - 1), 2 - (count % 3));

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kept.map((src, i) => (
          <div key={src} className={`${tileClass} border border-ink bg-gray-100`}>
            <input type="hidden" name="keepPhotos" value={src} />
            <Photo src={src} alt="" sizes="300px" />
            {i === 0 && <PrimaryBadge />}
            <RemoveButton onClick={() => setKept(kept.filter((p) => p !== src))} />
          </div>
        ))}
        {added.map((item, i) => (
          <div key={item.url} className={`${tileClass} border border-ink bg-gray-100`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt="" className="h-full w-full object-cover" />
            {kept.length + i === 0 && <PrimaryBadge />}
            <RemoveButton
              onClick={() => {
                URL.revokeObjectURL(item.url);
                sync(added.filter((a) => a !== item));
              }}
            />
          </div>
        ))}
        <label className={`${tileClass} border border-dashed border-gray-300 bg-white ${full ? "hidden" : ""}`}>
          <span className="flex h-full flex-col items-center justify-center gap-2 p-2 text-center text-sm text-gray-400">
            <ImageIcon />
            <span>
              {w.dropPhoto} <span className="text-accent">{w.browse}</span>
            </span>
          </span>
          <input
            ref={input}
            id={name}
            name={name}
            type="file"
            multiple
            accept={accept}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(event) => onPick(Array.from(event.target.files ?? []).filter((f) => !added.some((a) => a.file === f)))}
          />
        </label>
        {Array.from({ length: blanks }, (_, i) => (
          <div key={i} className={`${tileClass} hidden border border-gray-200 bg-white sm:block`} />
        ))}
      </div>
      {message && <p className="mt-2 text-sm text-danger">{message}</p>}
      <FieldError name={name} />
    </div>
  );
}

export function FileInput({
  name,
  label,
  hint,
  accept,
  mark,
}: {
  name: string;
  label: string;
  hint?: string;
  accept: string;
  mark?: FieldMark;
}) {
  const [fileName, setFileName] = useState("");
  const [tooLarge, setTooLarge] = useState(false);
  return (
    <Field name={name} label={label} hint={hint} mark={mark}>
      <div className="relative border border-dashed border-gray-300 bg-white px-4 py-6 text-center text-sm">
        <span className={fileName ? "font-semibold" : "text-gray-400"}>{fileName || w.dropFile}</span>
        <input
          id={name}
          name={name}
          type="file"
          accept={accept}
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(event) => {
            const file = event.target.files?.[0];
            const oversized = Boolean(file && file.size > MAX_BYTES);
            setTooLarge(oversized);
            if (oversized) event.target.value = "";
            setFileName(file && !oversized ? file.name : "");
          }}
        />
      </div>
      {tooLarge && <p className="mt-1 text-sm text-danger">{t.upload.tooLarge}</p>}
    </Field>
  );
}
