"use client";

import { useState } from "react";
import { t } from "@/lib/strings";
import { SelectInput, TextInput } from "./form";

const w = t.wizard;

// The account format depends on the method: wallets are phone numbers, banks use IBAN.
export function PayoutFields({ method, account }: { method: string; account: string }) {
  const [selected, setSelected] = useState(method);
  const isBank = selected === "BANK";
  return (
    <>
      <SelectInput
        name="payoutMethod"
        label={w.payoutMethod}
        placeholder={w.select}
        mark="required"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        options={(["JAZZCASH", "EASYPAISA", "BANK"] as const).map((m) => ({ value: m, label: w.payoutMethods[m] }))}
      />
      <TextInput
        key={isBank ? "bank" : "wallet"}
        name="payoutAccount"
        label={w.payoutAccount}
        mark="required"
        hint={isBank ? w.payoutBankHint : w.payoutWalletHint}
        placeholder={isBank ? w.payoutBankPlaceholder : w.payoutWalletPlaceholder}
        maxLength={isBank ? 24 : 11}
        digitsOnly={!isBank}
        defaultValue={(method === "BANK") === isBank ? account.replace(/^\+92/, "0") : ""}
      />
    </>
  );
}
