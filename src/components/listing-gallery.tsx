"use client";

import { useState } from "react";
import { t } from "@/lib/strings";
import { Photo } from "./photo";

const arrow = "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xl shadow";

export function ListingGallery({ photos, title }: { photos: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const l = t.listing;
  const count = photos.length;
  if (!count) return null;
  const go = (by: number) => setIndex((index + by + count) % count);

  return (
    <div>
      <div className="relative aspect-[3/2] overflow-hidden bg-gray-100">
        <Photo key={photos[index]} src={photos[index]} alt={l.photoAlt(title, index + 1)} sizes="(min-width: 1024px) 60vw, 100vw" eager />
        {count > 1 && (
          <>
            <button type="button" aria-label={l.previousPhoto} onClick={() => go(-1)} className={`${arrow} left-3`}>‹</button>
            <button type="button" aria-label={l.nextPhoto} onClick={() => go(1)} className={`${arrow} right-3`}>›</button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto">
          {photos.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={l.photoAlt(title, i + 1)}
              onClick={() => setIndex(i)}
              className={`relative aspect-[3/2] w-24 flex-none overflow-hidden border-2 ${i === index ? "border-ink" : "border-transparent opacity-60"}`}
            >
              <Photo src={src} alt="" sizes="96px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
