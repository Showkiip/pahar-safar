import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { colors } from "@/components/theme";
import { Button, Card, Field, Heading, Loading, Muted, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

type Info = { blocker: string | null; confirmWord: string; intro: string; removed: string[]; kept: string[] };

// The confirmation step for deleting the account, as on the website: what goes, what
// stays, then the password and the typed word.
export default function DeleteAccount() {
  const { call, signOut } = useSession();
  const { data, error: loadError, reload } = useLoad<Info>("/account/delete");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (loadError) return <Screen><Notice tone="error">{loadError}</Notice><Button title="Try again" variant="secondary" onPress={() => reload()} /></Screen>;
  if (!data) return <Loading />;

  async function submit() {
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      await call("/account/delete", { password, confirm });
      await signOut();
      router.replace("/login");
      Alert.alert("Your account was deleted", "Your details are gone and you are signed out everywhere.");
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setFieldErrors(e.fieldErrors);
      else setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Notice tone="error">{data.intro}</Notice>
      <Card>
        <Heading>What is removed</Heading>
        {data.removed.map((line) => <Text key={line} style={{ color: colors.ink, marginTop: 6 }}>• {line}</Text>)}
      </Card>
      <Card>
        <Heading>What stays</Heading>
        {data.kept.map((line) => <Text key={line} style={{ color: colors.ink, marginTop: 6 }}>• {line}</Text>)}
      </Card>
      {data.blocker ? (
        <Notice tone="warn">{data.blocker}</Notice>
      ) : (
        <View style={{ gap: 12 }}>
          {!!error && <Notice tone="error">{error}</Notice>}
          <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" error={fieldErrors.password} />
          <Field
            label={`Type ${data.confirmWord} to confirm`}
            value={confirm}
            onChangeText={setConfirm}
            autoCapitalize="characters"
            autoCorrect={false}
            error={fieldErrors.confirm}
          />
          <Button title="Delete my account for good" variant="danger" loading={busy} disabled={!password || !confirm} onPress={submit} />
        </View>
      )}
      <Muted>Changed your mind? Go back and nothing happens.</Muted>
    </Screen>
  );
}
