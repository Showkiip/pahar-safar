import type { Metadata } from "next";
import Link from "next/link";
import { createTripRequest } from "@/actions/trip-request";
import { ActionForm, SelectInput, SubmitButton, TextArea, TextInput } from "@/components/form";
import { KycNotice } from "@/components/kyc-notice";
import { pageClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { todayInPakistan } from "@/lib/format";
import { getActiveCategories } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { MAX_PEOPLE, NOTE_MIN, REQUEST_NOTE_MAX } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.requests.newTitle, robots: { index: false } };

function addDay(date: string) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export default async function NewTripRequestPage() {
  const user = await requireUser("/requests/new");
  const [categories, cities] = await Promise.all([
    getActiveCategories(),
    prisma.location.findMany({ where: { type: "CITY" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const r = t.requests;
  const tomorrow = addDay(todayInPakistan());

  return (
    <div className={`${pageClass} max-w-2xl py-6`}>
      <Link href="/requests" className="text-sm text-accent hover:underline">← {r.backToList}</Link>
      <h1 className="mt-3 text-2xl font-bold">{r.newTitle}</h1>
      <p className="mt-2 text-sm text-muted">{r.newIntro}</p>
      <div className="mt-4 empty:hidden">
        <KycNotice kyc={user.kyc} />
      </div>

      <ActionForm action={createTripRequest} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectInput
            name="categoryId"
            label={r.category}
            mark="required"
            placeholder={t.wizard.select}
            defaultValue=""
            options={categories.map((c) => ({ value: c.id, label: t.categories[c.key].name }))}
          />
          <SelectInput
            name="locationId"
            label={r.city}
            mark="required"
            placeholder={t.wizard.select}
            defaultValue=""
            options={cities.map((c) => ({ value: c.id, label: c.name }))}
          />
          <TextInput name="startDate" type="date" min={tomorrow} label={r.startDate} mark="required" />
          <TextInput name="endDate" type="date" min={tomorrow} label={r.endDate} mark="required" />
          <TextInput name="people" label={r.people} mark="required" digitsOnly maxLength={2} defaultValue="2" hint={`1 to ${MAX_PEOPLE}`} />
          <TextInput name="budget" label={r.budget} mark="optional" digitsOnly maxLength={9} hint={r.budgetHint} />
        </div>
        <TextArea
          name="note"
          label={r.note}
          mark="required"
          hint={r.noteHint}
          placeholder={r.notePlaceholder}
          rows={4}
          minLength={NOTE_MIN}
          maxLength={REQUEST_NOTE_MAX}
          counter="charCount"
        />
        <TextInput
          name="contactPhone"
          type="tel"
          label={r.phone}
          mark="required"
          hint={r.phoneHint}
          autoComplete="tel"
          defaultValue={user.phone ?? ""}
          maxLength={20}
        />
        <SubmitButton variant="dark" className="w-full sm:w-auto">{r.submit}</SubmitButton>
      </ActionForm>
    </div>
  );
}
