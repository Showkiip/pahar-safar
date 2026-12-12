import { Redirect } from "expo-router";
import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/components/theme";
import { Button, Field, Muted, Notice, Screen } from "@/components/ui";
import { API_URL, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function Login() {
  const { user, signIn } = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Redirect href="/home" />;

  async function submit() {
    if (!identifier.trim() || !password) {
      setError("Enter your email or phone and your password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signIn(identifier.trim(), password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen>
        <View style={{ alignItems: "center", marginTop: 32, marginBottom: 24 }}>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              backgroundColor: colors.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800" }}>⛰</Text>
          </View>
          <Text style={{ fontSize: 28, fontWeight: "800", color: colors.ink, marginTop: 14 }}>Pahar Safar</Text>
          <Muted style={{ textAlign: "center", marginTop: 6, fontSize: 16 }}>
            Tell us your trip. Verified tour companies and guides send you their best price.
          </Muted>
        </View>

        {error ? <Notice tone="error">{error}</Notice> : null}

        <View style={{ marginTop: 8 }}>
          <Field
            label="Email or phone"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="username"
            textContentType="username"
            placeholder="you@example.com or 03xx xxxxxxx"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            onSubmitEditing={submit}
            returnKeyType="go"
          />
          <Button title="Sign in" onPress={submit} loading={busy} />
        </View>

        <View style={{ marginTop: 24, gap: 10 }}>
          <Muted style={{ textAlign: "center" }}>New here? Creating an account takes a minute on the website.</Muted>
          <Button title="Create an account" variant="secondary" onPress={() => Linking.openURL(`${API_URL}/signup`)} />
          <Button title="Forgot password?" variant="secondary" onPress={() => Linking.openURL(`${API_URL}/forgot-password`)} />
        </View>
      </Screen>
    </SafeAreaView>
  );
}
