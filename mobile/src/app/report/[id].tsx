import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, View } from "react-native";
import { Button, Chip, Field, Heading, Label, Loading, Muted, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

type Options = { categories: { value: string; label: string }[]; min: number; max: number; intro: string };

// Report a vendor to Pahar Safar staff, from an offer. The vendor is not told who reported them.
export default function Report() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { call } = useSession();
  const { data, error: loadError, reload } = useLoad<Options>("/reports");
  const [category, setCategory] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // A quick double tap must not send the report twice.
  const sending = useRef(false);

  if (loadError) return <Screen><Notice tone="error">{loadError}</Notice><Button title="Try again" variant="secondary" onPress={() => reload()} /></Screen>;
  if (!data) return <Loading />;

  async function send() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      const result = await call<{ notice?: string }>("/reports", { target: "VENDOR", id, category, details });
      Alert.alert("Report sent", result.notice ?? "Thank you. Staff will look into it.");
      router.back();
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setFieldErrors(e.fieldErrors);
      else setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Heading>{name ? `Report ${name}` : "Report this vendor"}</Heading>
      <Muted>{data.intro}</Muted>
      {!!error && <Notice tone="error">{error}</Notice>}
      <Label>What is wrong</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {data.categories.map((c) => (
          <Chip key={c.value} label={c.label} selected={category === c.value} onPress={() => setCategory(c.value)} />
        ))}
      </View>
      {!!fieldErrors.category && <Notice tone="error">{fieldErrors.category}</Notice>}
      <Field
        label="What happened"
        hint={`${data.min} to ${data.max} characters. Include dates and what was said, if you can.`}
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={data.max}
        error={fieldErrors.reason}
      />
      <Button title="Send report" icon="flag-outline" loading={busy} disabled={!category || details.trim().length < data.min} onPress={send} />
    </Screen>
  );
}
