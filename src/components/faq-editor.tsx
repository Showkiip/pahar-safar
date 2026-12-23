"use client";

import { useState } from "react";
import type { Faq } from "@/lib/listing-content";
import { t } from "@/lib/strings";
import { FieldError, Mark, useFormErrors } from "./form";
import { inputClass } from "./ui";

const w = t.wizard;
type Item = Faq & { key: number };

export function FaqEditor({ initial }: { initial: Faq[] }) {
  const [items, setItems] = useState<Item[]>(initial.map((f, key) => ({ ...f, key })));
  const [open, setOpen] = useState<number | null>(null);
  const [nextKey, setNextKey] = useState(initial.length);
  const errors = useFormErrors();

  const update = (key: number, patch: Partial<Faq>) =>
    setItems(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const move = (index: number, by: number) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setItems(next);
  };

  return (
    <div>
      <input type="hidden" name="faqs" value={JSON.stringify(items.map(({ question, answer }) => ({ question, answer })))} />
      <div className="flex items-end justify-between border-b border-gray-300 pb-6">
        <h2 className="text-3xl font-normal text-gray-600">
          {w.faqTitle}
          <span className="text-base"><Mark mark="optional" /></span>
        </h2>
        <button
          type="button"
          className="text-sm font-semibold text-accent"
          onClick={() => {
            setItems([...items, { key: nextKey, question: "", answer: "" }]);
            setOpen(nextKey);
            setNextKey(nextKey + 1);
          }}
        >
          {w.addFaq}
        </button>
      </div>
      <p className="mb-5 mt-6 text-sm text-muted">{w.faqIntro}</p>
      <div className="space-y-3">
        {items.map((item, index) => {
          const hasError = Boolean(errors[`faq.${index}.question`] || errors[`faq.${index}.answer`]);
          const isOpen = open === item.key || hasError;
          return (
            <div key={item.key} className="border border-gray-300 bg-white">
              <div className="flex items-center gap-1 pl-2">
                <div className="flex flex-col text-sm leading-none text-muted">
                  <button type="button" aria-label={w.moveUp} disabled={index === 0} onClick={() => move(index, -1)} className="flex h-8 w-10 items-center justify-center hover:text-ink disabled:opacity-30">▲</button>
                  <button type="button" aria-label={w.moveDown} disabled={index === items.length - 1} onClick={() => move(index, 1)} className="flex h-8 w-10 items-center justify-center hover:text-ink disabled:opacity-30">▼</button>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(open === item.key ? null : item.key)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-4 p-5 text-left"
                >
                  <span className="flex-1 font-semibold">{item.question || w.faqQuestion}</span>
                  <span aria-hidden="true" className="text-muted">{isOpen ? "⌃" : "⌄"}</span>
                </button>
              </div>
              {isOpen && (
                <div className="space-y-3 border-t border-line p-5">
                  <div>
                    <input
                      aria-label={w.faqQuestion}
                      data-field={`faq.${index}.question`}
                      placeholder={w.faqQuestion}
                      maxLength={150}
                      value={item.question}
                      onChange={(e) => update(item.key, { question: e.target.value })}
                      className={inputClass}
                    />
                    <FieldError name={`faq.${index}.question`} />
                  </div>
                  <div>
                    <textarea
                      aria-label={w.faqAnswer}
                      data-field={`faq.${index}.answer`}
                      placeholder={w.faqAnswer}
                      maxLength={600}
                      rows={3}
                      value={item.answer}
                      onChange={(e) => update(item.key, { answer: e.target.value })}
                      className={inputClass}
                    />
                    <FieldError name={`faq.${index}.answer`} />
                  </div>
                  <button type="button" className="text-sm font-semibold text-danger" onClick={() => setItems(items.filter((x) => x.key !== item.key))}>
                    {w.remove}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
