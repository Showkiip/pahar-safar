"use client";

import type { AccountKind, IdType, KycDocType } from "@prisma/client";
import { useState } from "react";
import { submitKyc } from "@/actions/kyc";
import { kycDocs } from "@/lib/accounts";
import { t } from "@/lib/strings";
import { ActionForm, RowLayout, SelectInput, SubmitButton, TextInput } from "./form";
import { FileInput } from "./photo-picker";
import { cardClass } from "./ui";

const k = t.kyc;
const IMAGE_TYPES = "image/jpeg,image/png,image/webp";
const DOC_TYPES = `${IMAGE_TYPES},application/pdf`;

export type KycDefaults = {
  legalName: string;
  idType: IdType;
  idNumber: string;
  nationality: string;
  dateOfBirth: string;
  businessLegalName: string;
  registrationNumber: string;
  tourismLicenseNumber: string;
  businessAddress: string;
};

export function KycForm({
  defaults,
  kind,
  docsOnFile,
  today,
  resubmit,
}: {
  defaults: KycDefaults;
  kind: AccountKind | null;
  docsOnFile: { idType: IdType; types: KycDocType[] } | null;
  today: string;
  resubmit: boolean;
}) {
  const [idType, setIdType] = useState<IdType>(defaults.idType);
  // Photos count only for the ID type they were taken of.
  const onFile = docsOnFile?.idType === idType ? docsOnFile.types : [];
  const company = kind === "COMPANY";

  return (
    <ActionForm action={submitKyc} className="space-y-4">
      <section className={cardClass}>
        <h2 className="mb-4 text-lg font-semibold">{k.personTitle}</h2>
        <RowLayout>
          <TextInput name="legalName" label={k.legalName} mark="required" maxLength={80} autoComplete="name" defaultValue={defaults.legalName} />
          <SelectInput
            name="idType"
            label={k.idType}
            mark="required"
            value={idType}
            onChange={(event) => setIdType(event.target.value as IdType)}
            options={(["CNIC", "PASSPORT"] as const).map((value) => ({ value, label: k.idTypes[value] }))}
          />
          <TextInput
            key={idType}
            name="idNumber"
            label={k.idNumber}
            hint={k.idNumberHint}
            mark="required"
            maxLength={idType === "CNIC" ? 15 : 12}
            placeholder={idType === "CNIC" ? "12345-1234567-1" : "AB1234567"}
            defaultValue={defaults.idType === idType ? defaults.idNumber : ""}
          />
          {idType === "PASSPORT" && (
            <TextInput name="nationality" label={k.nationality} hint={k.nationalityHint} mark="required" maxLength={60} defaultValue={defaults.nationality} />
          )}
          <TextInput name="dateOfBirth" type="date" label={k.dateOfBirth} mark="required" max={today} min="1900-01-01" defaultValue={defaults.dateOfBirth} />
        </RowLayout>
      </section>

      {company && (
        <section className={cardClass}>
          <h2 className="mb-1 text-lg font-semibold">{k.businessTitle}</h2>
          <p className="mb-4 text-sm text-muted">{k.companyIntro}</p>
          <RowLayout>
            <TextInput name="businessLegalName" label={k.businessLegalName} mark="required" maxLength={100} defaultValue={defaults.businessLegalName} />
            <TextInput name="registrationNumber" label={k.registrationNumber} hint={k.registrationHint} mark="required" maxLength={30} defaultValue={defaults.registrationNumber} />
            <TextInput name="tourismLicenseNumber" label={k.tourismLicenseNumber} hint={k.tourismLicenseHint} mark="optional" maxLength={30} defaultValue={defaults.tourismLicenseNumber} />
            <TextInput name="businessAddress" label={k.businessAddress} mark="required" maxLength={200} autoComplete="street-address" defaultValue={defaults.businessAddress} />
          </RowLayout>
        </section>
      )}

      <section className={cardClass}>
        <h2 className="mb-1 text-lg font-semibold">{k.docsTitle}</h2>
        <p className="mb-4 text-sm text-muted">{k.docsHint}</p>
        <RowLayout>
          {kycDocs(idType, kind).map(({ type, required }) => (
            <FileInput
              key={`${idType}-${type}`}
              name={`doc.${type}`}
              accept={type === "SELFIE" ? IMAGE_TYPES : DOC_TYPES}
              label={type === "ID_FRONT" && idType === "PASSPORT" ? k.passportFront : k.docs[type]}
              mark={required ? "required" : "optional"}
              hint={onFile.includes(type) ? k.onFile : type === "SELFIE" ? k.selfieHint : undefined}
            />
          ))}
        </RowLayout>
        <p className="mt-4 text-xs text-muted">{k.privacy}</p>
      </section>

      <SubmitButton variant="dark">{resubmit ? k.resubmit : k.submit}</SubmitButton>
    </ActionForm>
  );
}
