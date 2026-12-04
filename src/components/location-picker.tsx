"use client";

import { useState } from "react";
import { t } from "@/lib/strings";
import { FieldError } from "./form";
import { inputClass } from "./ui";

export type LocationNode = { id: string; name: string; type: string; parentId: string | null };

function trailTo(nodes: LocationNode[], id: string | null) {
  const trail: Record<string, string> = {};
  let current = nodes.find((n) => n.id === id);
  while (current) {
    trail[current.type] = current.id;
    const parentId: string | null = current.parentId;
    current = nodes.find((n) => n.id === parentId);
  }
  return trail;
}

export function LocationPicker({ nodes, selectedId }: { nodes: LocationNode[]; selectedId: string | null }) {
  const initial = trailTo(nodes, selectedId);
  const onlyChild = (type: string, parentId: string | null) => {
    const options = nodes.filter((n) => n.type === type && n.parentId === parentId);
    return options.length === 1 ? options[0].id : "";
  };

  const [country, setCountry] = useState(initial.COUNTRY ?? onlyChild("COUNTRY", null));
  const [region, setRegion] = useState(initial.REGION ?? onlyChild("REGION", country || null));
  const [city, setCity] = useState(initial.CITY ?? "");
  const [area, setArea] = useState(initial.AREA ?? "");

  const w = t.wizard;
  const renderSelect = (
    name: string,
    label: string,
    type: string,
    parent: string | null,
    value: string,
    change: (v: string) => void,
  ) => (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs font-medium text-muted">{label}</label>
      <select id={name} name={name} value={value} onChange={(e) => change(e.target.value)} className={inputClass}>
        <option value="">{w.select}</option>
        {nodes
          .filter((n) => n.type === type && n.parentId === parent)
          .map((n) => (
            <option key={n.id} value={n.id}>{n.name}</option>
          ))}
      </select>
      <FieldError name={name} />
    </div>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {renderSelect("country", w.country, "COUNTRY", null, country, (v) => {
        setCountry(v);
        setRegion("");
        setCity("");
        setArea("");
      })}
      {renderSelect("region", w.region, "REGION", country || "-", region, (v) => {
        setRegion(v);
        setCity("");
        setArea("");
      })}
      {renderSelect("city", w.city, "CITY", region || "-", city, (v) => {
        setCity(v);
        setArea("");
      })}
      {renderSelect("area", w.area, "AREA", city || "-", area, setArea)}
    </div>
  );
}
