"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { sendMessage } from "@/actions/chat";
import type { ChatMessage } from "@/lib/chat";
import { MAX_ATTACHMENTS, MESSAGE_MAX, POLL_FAST, POLL_WITH_REALTIME } from "@/lib/chat-rules";
import { t } from "@/lib/strings";
import { Icon } from "./admin-icons";
import { CHAT_EVENT, LIVE_EVENT } from "./realtime-listener";

const c = t.chat;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

// Pakistan time, like the rest of the site, so the server and the browser agree.
const TIME_ZONE = "Asia/Karachi";
const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

function dayLabel(iso: string) {
  const day = new Date(iso);
  const now = Date.now();
  if (dayKey(day) === dayKey(new Date(now))) return c.today;
  if (dayKey(day) === dayKey(new Date(now - 86_400_000))) return c.yesterday;
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
}

function fileSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function merge(current: ChatMessage[], incoming: ChatMessage[]) {
  if (!incoming.length) return current;
  const seen = new Set(current.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...current, ...added].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : current;
}

function Bubble({ message }: { message: ChatMessage }) {
  const mine = message.mine;
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] sm:max-w-[70%] ${mine ? "items-end" : "items-start"} flex flex-col gap-1`}>
        {message.attachments.map((file) =>
          file.type.startsWith("image/") ? (
            <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="block min-h-16 min-w-16 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={file.url} alt={file.name} className="max-h-64 min-h-16 w-auto min-w-16 max-w-full object-cover" loading="lazy" />
            </a>
          ) : (
            <a
              key={file.url}
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="flex w-64 max-w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 hover:border-accent"
            >
              <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-bold text-red-600">PDF</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{file.name}</span>
                <span className="text-xs text-slate-500">{fileSize(file.size)}</span>
              </span>
            </a>
          ),
        )}
        {message.body && (
          <p
            className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-6 ${
              mine ? "rounded-br-md bg-accent text-white" : "rounded-bl-md border border-slate-200 bg-white text-ink"
            }`}
          >
            {message.body}
          </p>
        )}
        <span className="px-1 text-[11px] text-slate-400">{timeLabel(message.createdAt)}</span>
      </div>
    </div>
  );
}

export function ChatThread({
  conversationId,
  initial,
  contactAllowed,
  open,
}: {
  conversationId: string;
  initial: ChatMessage[];
  contactAllowed: boolean;
  open: boolean;
}) {
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  // Server actions run inside a transition, as elsewhere in the app.
  const [sending, startSending] = useTransition();
  const [live, setLive] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(initial.at(-1)?.createdAt ?? null);
  const fetching = useRef(false);
  const router = useRouter();

  // The sidebar badge was counted before this page marked the conversation read.
  useEffect(() => {
    router.refresh();
  }, [conversationId, router]);

  useEffect(() => {
    latest.current = messages.at(-1)?.createdAt ?? null;
  }, [messages]);

  const fetchNew = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      const query = latest.current ? `?after=${encodeURIComponent(latest.current)}` : "";
      const response = await fetch(`/api/chat/${conversationId}/messages${query}`, { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as { messages: ChatMessage[] };
        setMessages((current) => merge(current, data.messages));
      }
    } catch {
      // Offline for a moment; the next check tries again.
    } finally {
      fetching.current = false;
    }
  }, [conversationId]);

  // Checks often without a live connection, rarely with one, and not while hidden.
  useEffect(() => {
    setLive(Boolean(window.__chatLive));
    const onLive = (event: Event) => setLive(Boolean((event as CustomEvent<boolean>).detail));
    const onMessage = (event: Event) => {
      if ((event as CustomEvent<string>).detail === conversationId) fetchNew();
    };
    const onVisible = () => document.visibilityState === "visible" && fetchNew();
    window.addEventListener(LIVE_EVENT, onLive);
    window.addEventListener(CHAT_EVENT, onMessage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(LIVE_EVENT, onLive);
      window.removeEventListener(CHAT_EVENT, onMessage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [conversationId, fetchNew]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchNew();
    }, live ? POLL_WITH_REALTIME : POLL_FAST);
    return () => clearInterval(timer);
  }, [live, fetchNew]);

  // Stays at the newest message.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  function grow() {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  function pickFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const fitting = picked.filter((f) => f.size <= MAX_BYTES);
    const room = MAX_ATTACHMENTS - files.length;
    setError(fitting.length < picked.length ? t.upload.tooLarge : fitting.length > room ? c.tooManyFiles(MAX_ATTACHMENTS) : "");
    setFiles([...files, ...fitting.slice(0, Math.max(0, room))]);
  }

  function send(event?: FormEvent) {
    event?.preventDefault();
    if (sending) return;
    const body = text.trim();
    if (!body && !files.length) return;
    setError("");
    const fd = new FormData();
    fd.set("body", body);
    files.forEach((file) => fd.append("files", file));
    startSending(async () => {
      try {
        const result = await sendMessage(conversationId, fd);
        if (result.error || !result.message) {
          setError(result.error ?? c.failed);
          return;
        }
        const sent = result.message;
        setMessages((current) => merge(current, [sent]));
        setText("");
        setFiles([]);
        requestAnimationFrame(() => {
          grow();
          box.current?.focus();
        });
      } catch {
        setError(c.failed);
      }
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // On phones Enter adds a line; the Send button sends.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (event.key === "Enter" && !event.shiftKey && !touch && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  let lastDay = "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-5" aria-live="polite">
        {!contactAllowed && (
          <p className="mx-auto max-w-md rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-900">{c.contactLocked}</p>
        )}
        {messages.length === 0 && <p className="py-10 text-center text-sm text-slate-500">{c.noMessages}</p>}
        {messages.map((message) => {
          const day = dayLabel(message.createdAt);
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={message.id}>
              {showDay && (
                <p className="my-3 text-center">
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-slate-500 shadow-sm">{day}</span>
                </p>
              )}
              <Bubble message={message} />
            </div>
          );
        })}
      </div>

      {open ? (
        <form onSubmit={send} className="border-t border-slate-200 bg-white p-2 sm:p-3">
          {error && (
            <p role="alert" className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          {files.length > 0 && (
            <ul className="mb-2 flex flex-wrap gap-2">
              {files.map((file, i) => (
                <li key={`${file.name}-${i}`} className="flex max-w-full items-center gap-2 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-xs">
                  <span className="max-w-[12rem] truncate">{file.name}</span>
                  <button
                    type="button"
                    aria-label={c.removeFile(file.name)}
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    className="rounded-full p-1 text-slate-500 hover:bg-slate-200 hover:text-ink"
                  >
                    <Icon name="x" className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-end gap-2">
            <label
              className={`flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink ${
                files.length >= MAX_ATTACHMENTS ? "pointer-events-none opacity-40" : ""
              }`}
              title={c.attach}
            >
              <span className="sr-only">{c.attach}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
              </svg>
              <input
                type="file"
                multiple
                accept={ACCEPT}
                className="sr-only"
                onChange={(event) => {
                  pickFiles(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>
            <label className="min-w-0 flex-1">
              <span className="sr-only">{c.placeholder}</span>
              <textarea
                ref={box}
                rows={1}
                value={text}
                maxLength={MESSAGE_MAX}
                placeholder={c.placeholder}
                onChange={(event) => {
                  setText(event.target.value);
                  grow();
                }}
                onKeyDown={onKeyDown}
                className="block max-h-40 min-h-11 w-full resize-none rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-[15px] leading-6 shadow-sm placeholder:text-slate-400 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
              />
            </label>
            <button
              type="submit"
              disabled={sending || (!text.trim() && !files.length)}
              aria-label={c.send}
              className="flex h-11 flex-none items-center justify-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-white shadow-sm hover:bg-accent-dark disabled:opacity-50"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />
              </svg>
              <span className="hidden sm:inline">{sending ? c.sending : c.send}</span>
            </button>
          </div>
          <p className="mt-1.5 hidden px-1 text-[11px] text-slate-400 sm:block">
            {c.enterHint} · {live ? c.live : c.offline}
          </p>
        </form>
      ) : (
        <p className="border-t border-slate-200 bg-white p-4 text-center text-sm text-slate-500">{c.notAllowed}</p>
      )}
    </div>
  );
}
