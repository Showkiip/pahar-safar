"use client";

import { t } from "@/lib/strings";
import { TextArea } from "./form";

const w = t.wizard;

export function change(area: HTMLTextAreaElement, text: string, start: number, end: number) {
  area.setRangeText(text, start, end, "end");
  area.focus();
  // Tells the counter and the error display that the text changed.
  area.dispatchEvent(new Event("input", { bubbles: true }));
}

export function wrap(area: HTMLTextAreaElement, mark: string) {
  const { selectionStart: start, selectionEnd: end, value } = area;
  change(area, `${mark}${value.slice(start, end)}${mark}`, start, end);
}

export function prefixLines(area: HTMLTextAreaElement, numbered: boolean) {
  const { selectionStart, selectionEnd, value } = area;
  const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const lines = value.slice(start, selectionEnd).split("\n");
  change(area, lines.map((line, i) => `${numbered ? `${i + 1}.` : "-"} ${line}`).join("\n"), start, selectionEnd);
}

export function DescriptionEditor({
  name,
  label,
  maxLength,
  defaultValue,
}: {
  name: string;
  label: string;
  maxLength: number;
  defaultValue: string;
}) {
  const area = () => document.getElementById(name) as HTMLTextAreaElement;
  const tools = [
    { label: w.toolbar.bold, show: <b>B</b>, run: () => wrap(area(), "**") },
    { label: w.toolbar.italic, show: <i>I</i>, run: () => wrap(area(), "*") },
    { label: w.toolbar.numbers, show: "1.", run: () => prefixLines(area(), true) },
    { label: w.toolbar.bullets, show: "•", run: () => prefixLines(area(), false) },
  ];
  const toolbar = (
    <div className="flex gap-1 border border-b-0 border-gray-300 bg-white px-2 py-1.5">
      {tools.map((tool) => (
        <button
          key={tool.label}
          type="button"
          aria-label={tool.label}
          title={tool.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={tool.run}
          className="h-8 w-8 rounded text-sm hover:bg-gray-100"
        >
          {tool.show}
        </button>
      ))}
    </div>
  );
  return (
    <TextArea
      name={name}
      label={label}
      mark="required"
      rows={12}
      maxLength={maxLength}
      counter="charCount"
      defaultValue={defaultValue}
      above={toolbar}
      className="block w-full border border-gray-300 bg-white px-3 py-2.5 text-base outline-none focus:border-accent lg:text-sm"
    />
  );
}
