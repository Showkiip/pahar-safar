"use client";

import { useState, type FormEvent } from "react";
import { BLOG_LIMITS as L, slugify } from "@/lib/blog";
import type { FormAction } from "@/lib/form";
import { t } from "@/lib/strings";
import { change, prefixLines, wrap } from "./description-editor";
import { ActionForm, RowFrame, RowLayout, SelectInput, SubmitButton, TextArea, TextInput } from "./form";
import { Photo } from "./photo";
import { FileInput } from "./photo-picker";

const b = t.admin.blog;
const f = b.fields;

export type PostFormValues = {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  topic: string;
  locationId: string;
  categoryId: string;
  authorName: string;
  coverPhoto: string;
  coverAlt: string;
  metaTitle: string;
  metaDescription: string;
};

type Option = { value: string; label: string };

function linePrefix(area: HTMLTextAreaElement, mark: string) {
  const { selectionStart, selectionEnd, value } = area;
  const start = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const lines = value.slice(start, selectionEnd).split("\n");
  change(area, lines.map((line) => `${mark} ${line.replace(/^(#{1,3}|>)\s+/, "")}`).join("\n"), start, selectionEnd);
}

function insertLink(area: HTMLTextAreaElement) {
  const href = window.prompt(b.toolbar.linkPrompt)?.trim();
  if (!href) return;
  const { selectionStart: start, selectionEnd: end, value } = area;
  change(area, `[${value.slice(start, end) || href}](${href})`, start, end);
}

function Toolbar() {
  const area = () => document.getElementById("body") as HTMLTextAreaElement;
  const k = b.toolbar;
  const tools = [
    { label: k.h2, show: "H2", run: () => linePrefix(area(), "##") },
    { label: k.h3, show: "H3", run: () => linePrefix(area(), "###") },
    { label: k.bold, show: <b>B</b>, run: () => wrap(area(), "**") },
    { label: k.italic, show: <i>I</i>, run: () => wrap(area(), "*") },
    { label: k.bullets, show: "•", run: () => prefixLines(area(), false) },
    { label: k.numbers, show: "1.", run: () => prefixLines(area(), true) },
    { label: k.quote, show: "❝", run: () => linePrefix(area(), ">") },
    { label: k.link, show: "🔗", run: () => insertLink(area()) },
  ];
  return (
    <div className="flex flex-wrap gap-1 rounded-t-md border border-b-0 border-line bg-white px-2 py-1.5">
      {tools.map((tool) => (
        <button
          key={tool.label}
          type="button"
          aria-label={tool.label}
          title={tool.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={tool.run}
          className="h-8 min-w-8 rounded px-1 text-sm hover:bg-gray-100"
        >
          {tool.show}
        </button>
      ))}
    </div>
  );
}

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function PostEditor({
  action,
  values,
  slugLocked,
  isPublished,
  topics,
  locations,
  categories,
  siteUrl,
}: {
  action: FormAction;
  values: PostFormValues;
  slugLocked: boolean;
  isPublished: boolean;
  topics: Option[];
  locations: Option[];
  categories: Option[];
  siteUrl: string;
}) {
  const [live, setLive] = useState(values);

  function onInput(event: FormEvent<HTMLDivElement>) {
    const { name, value } = event.target as HTMLInputElement;
    if (name in values) setLive((current) => ({ ...current, [name]: value }));
  }

  const slug = slugLocked ? values.slug : slugify(live.slug || live.title);
  const snippetTitle = clip(live.metaTitle || live.title, 60);
  const snippetText = clip(live.metaDescription || live.excerpt, 160);
  const host = siteUrl.replace(/^https?:\/\//, "");

  return (
    <ActionForm action={action} className="rounded-lg border border-line bg-white p-5 md:p-8">
      <div onInput={onInput}>
        <RowLayout>
          <TextInput name="title" label={f.title} hint={f.titleHint} mark="required" defaultValue={values.title} maxLength={L.titleMax} />

          {slugLocked ? (
            <RowFrame label={f.slug} hint={f.slugLocked}>
              <p className="break-all py-2.5 text-sm text-muted">/blog/{values.slug}</p>
            </RowFrame>
          ) : (
            <TextInput name="slug" label={f.slug} hint={f.slugHint} mark="optional" defaultValue={values.slug} maxLength={L.slugMax} />
          )}

          <TextArea name="excerpt" label={f.excerpt} hint={f.excerptHint} mark="required" rows={3} maxLength={L.excerptMax} counter="charCount" defaultValue={values.excerpt} />

          <TextArea
            name="body"
            label={f.body}
            hint={f.bodyHint}
            mark="required"
            rows={22}
            maxLength={L.bodyMax}
            counter="charCount"
            defaultValue={values.body}
            above={<Toolbar />}
            className="block w-full rounded-b-md border border-line bg-white px-3 py-2.5 font-mono text-base leading-6 outline-none focus:border-accent sm:text-sm"
          />

          <SelectInput name="topic" label={f.topic} mark="required" options={topics} defaultValue={values.topic} />
          <SelectInput name="locationId" label={f.location} hint={f.locationHint} mark="optional" options={locations} placeholder={f.anyLocation} defaultValue={values.locationId} />
          <SelectInput name="categoryId" label={f.category} hint={f.categoryHint} mark="optional" options={categories} placeholder={f.anyCategory} defaultValue={values.categoryId} />
          <TextInput name="authorName" label={f.author} mark="required" defaultValue={values.authorName} maxLength={L.authorMax} />

          <div className="space-y-3">
            {values.coverPhoto && (
              <div className="md:pl-[270px]">
                <div className="relative aspect-[1200/630] max-w-sm overflow-hidden rounded-md bg-gray-100">
                  <Photo src={values.coverPhoto} alt="" sizes="384px" />
                </div>
              </div>
            )}
            <FileInput name="cover" label={f.cover} hint={f.coverHint} accept="image/jpeg,image/png,image/webp" mark="required" />
          </div>
          <TextInput name="coverAlt" label={f.coverAlt} hint={f.coverAltHint} mark="required" defaultValue={values.coverAlt} maxLength={L.altMax} />

          <TextArea name="metaTitle" label={f.metaTitle} hint={f.metaTitleHint} mark="optional" rows={2} maxLength={L.metaTitleMax} counter="charCount" softHint={{ after: L.metaTitleSoft, text: f.metaTitleSoft }} defaultValue={values.metaTitle} />
          <TextArea name="metaDescription" label={f.metaDescription} hint={f.metaDescriptionHint} mark="optional" rows={3} maxLength={L.metaDescriptionMax} counter="charCount" softHint={{ after: L.metaDescriptionSoft, text: f.metaDescriptionSoft }} defaultValue={values.metaDescription} />

          <RowFrame label={f.snippet}>
            <div className="rounded-md border border-line p-4">
              <p className="truncate text-xs text-muted">
                {host}/blog/{slug}
              </p>
              <p className="mt-1 text-lg leading-6 text-blue-800">{snippetTitle}</p>
              <p className="mt-1 text-sm leading-5 text-muted">{snippetText}</p>
            </div>
          </RowFrame>
        </RowLayout>
      </div>
      <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        {isPublished ? (
          <SubmitButton variant="dark" name="intent" value="publish">
            {b.update}
          </SubmitButton>
        ) : (
          <>
            <SubmitButton variant="secondary" name="intent" value="draft">
              {b.saveDraft}
            </SubmitButton>
            <SubmitButton variant="dark" name="intent" value="publish">
              {b.publish}
            </SubmitButton>
          </>
        )}
      </div>
    </ActionForm>
  );
}
