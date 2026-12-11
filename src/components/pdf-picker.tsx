"use client";

import { useRef, useState } from "react";
import type { ListingFile } from "@/lib/listing-content";
import { t } from "@/lib/strings";
import { Icon } from "./admin-icons";
import { FieldError } from "./form";

const MAX_BYTES = 5 * 1024 * 1024;

function size(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function Row({ name, bytes, href, onRemove }: { name: string; bytes: number; href?: string; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
      <Icon name="doc" className="h-5 w-5 flex-none text-red-500" />
      <div className="min-w-0 flex-1">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-ink hover:underline">
            {name}
          </a>
        ) : (
          <p className="truncate text-sm font-medium text-ink">{name}</p>
        )}
        <p className="text-xs text-slate-500">{size(bytes)}</p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t.chat.removeFile(name)}
        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-danger"
      >
        <Icon name="x" className="h-4 w-4" />
      </button>
    </li>
  );
}

// Like the photo gallery: chosen files live in the real file input, so the form
// submits them as ordinary multipart data.
export function PdfPicker({ name, existing, max }: { name: string; existing: ListingFile[]; max: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [kept, setKept] = useState(existing);
  const [added, setAdded] = useState<File[]>([]);
  const [message, setMessage] = useState("");

  function sync(next: File[]) {
    setAdded(next);
    const transfer = new DataTransfer();
    next.forEach((file) => transfer.items.add(file));
    if (input.current) input.current.files = transfer.files;
  }

  function onPick(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const pdfs = picked.filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    const fitting = pdfs.filter((f) => f.size <= MAX_BYTES);
    const room = Math.max(0, max - kept.length - added.length);
    const accepted = fitting.slice(0, room);
    setMessage(
      pdfs.length < picked.length
        ? t.upload.pdfOnly
        : fitting.length < pdfs.length
          ? t.upload.tooLarge
          : accepted.length < fitting.length
            ? t.wizard.errors.pdfsMax(max)
            : "",
    );
    sync([...added, ...accepted]);
  }

  const full = kept.length + added.length >= max;

  return (
    <div>
      {kept.map((file) => (
        <input key={file.url} type="hidden" name="keepFiles" value={file.url} />
      ))}
      {(kept.length > 0 || added.length > 0) && (
        <ul className="mb-3 space-y-2">
          {kept.map((file) => (
            <Row key={file.url} name={file.name} bytes={file.size} href={file.url} onRemove={() => setKept(kept.filter((f) => f !== file))} />
          ))}
          {added.map((file, i) => (
            <Row key={`${file.name}-${i}`} name={file.name} bytes={file.size} onRemove={() => sync(added.filter((f) => f !== file))} />
          ))}
        </ul>
      )}
      <input ref={input} type="file" name={name} accept="application/pdf" multiple className="sr-only" tabIndex={-1} aria-hidden="true" />
      <button
        type="button"
        disabled={full}
        onClick={() => {
          // A separate picker, so choosing again does not drop files already chosen.
          const picker = document.createElement("input");
          picker.type = "file";
          picker.accept = "application/pdf";
          picker.multiple = true;
          picker.onchange = () => onPick(picker.files);
          picker.click();
        }}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Icon name="plus" className="h-4 w-4" />
        {t.wizard.addPdf}
      </button>
      {message && <p className="mt-2 text-sm text-danger">{message}</p>}
      <FieldError name={name} />
    </div>
  );
}
