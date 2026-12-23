import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors, radius } from "./theme";

export function Screen({ children, onRefresh, refreshing = false }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={styles.screen}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} /> : undefined}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>["name"];
  style?: ViewStyle;
};

export function Button({ title, onPress, variant = "primary", loading, disabled, icon, style }: ButtonProps) {
  const primary = variant === "primary";
  const color = primary ? "#fff" : variant === "danger" ? colors.danger : colors.accentDark;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonSecondary,
        variant === "danger" && { borderColor: "#f1c4bf" },
        (disabled || loading) && { opacity: 0.55 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon && <Ionicons name={icon} size={20} color={color} />}
          <Text style={[styles.buttonText, { color }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <Text style={styles.heading}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "good"; children: ReactNode }) {
  const look = {
    info: { backgroundColor: colors.accentSoft, color: colors.accentDark },
    warn: { backgroundColor: colors.amberSoft, color: colors.amber },
    error: { backgroundColor: colors.dangerSoft, color: colors.danger },
    good: { backgroundColor: colors.greenSoft, color: colors.green },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: look.backgroundColor }]}>
      {typeof children === "string" ? <Text style={{ color: look.color, fontSize: 15, lineHeight: 21 }}>{children}</Text> : children}
    </View>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string; hint?: string };

export function Field({ label, error, hint, style, multiline, ...input }: FieldProps) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={colors.placeholder}
        multiline={multiline}
        style={[styles.input, multiline && styles.textarea, error ? { borderColor: colors.danger } : null, style]}
        textAlignVertical={multiline ? "top" : "center"}
        {...input}
      />
      {hint && !error ? <Muted style={{ marginTop: 6 }}>{hint}</Muted> : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

// A choice that can be tapped on or off, like the pills on the website.
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      {selected && <Ionicons name="checkmark" size={16} color={colors.accentDark} />}
      <Text style={[styles.chipText, selected && { color: colors.accentDark }]}>{label}</Text>
    </Pressable>
  );
}

export type Tone = "gray" | "green" | "blue" | "amber" | "red";

// A small status pill: green open/confirmed, blue offers, amber waiting, red cancelled, grey done.
export function Badge({ label, tone = "gray" }: { label: string; tone?: Tone }) {
  const look = {
    gray: [colors.graySoft, colors.muted],
    green: [colors.greenSoft, colors.green],
    blue: [colors.accentSoft, colors.lakeDark],
    amber: [colors.amberSoft, colors.amber],
    red: [colors.dangerSoft, colors.danger],
  }[tone];
  return (
    <View style={{ backgroundColor: look[0], borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" }}>
      <Text style={{ color: look[1], fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

// A vendor's or person's initials in a rounded square, in place of a logo.
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: colors.accentSoft,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: colors.accent, fontWeight: "800", fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

// A row that looks like an input and opens a picker when tapped.
export function SelectRow({
  label,
  value,
  placeholder,
  onPress,
  error,
}: {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  error?: string;
}) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Label>{label}</Label>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={[styles.input, styles.selectRow, error ? { borderColor: colors.danger } : null]}
      >
        <Text style={{ fontSize: 16, color: value ? colors.ink : colors.placeholder, flex: 1 }} numberOfLines={2}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

export function Empty({ icon, title, text }: { icon: ComponentProps<typeof Ionicons>["name"]; title: string; text?: string }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, paddingHorizontal: 20 }}>
      <View style={{ backgroundColor: colors.accentSoft, borderRadius: 999, padding: 16, marginBottom: 12 }}>
        <Ionicons name={icon} size={30} color={colors.accent} />
      </View>
      <Text style={[styles.heading, { textAlign: "center" }]}>{title}</Text>
      {text ? <Muted style={{ textAlign: "center", marginTop: 6 }}>{text}</Muted> : null}
    </View>
  );
}

export function Row({ icon, text }: { icon: ComponentProps<typeof Ionicons>["name"]; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 6 }}>
      <Ionicons name={icon} size={17} color={colors.muted} style={{ marginTop: 2 }} />
      <Text style={{ fontSize: 15, color: colors.ink, flex: 1, lineHeight: 21 }}>{text}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 48, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 16, borderWidth: 1, borderColor: colors.line },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  heading: { fontSize: 18, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  label: { fontSize: 15, fontWeight: "600", color: colors.ink, marginBottom: 6 },
  error: { color: colors.danger, fontSize: 14, marginTop: 6 },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: "#fff",
  },
  textarea: { minHeight: 110 },
  selectRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  button: { minHeight: 52, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border },
  buttonText: { fontSize: 16, fontWeight: "700" },
  notice: { borderRadius: 12, padding: 14 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { fontSize: 15, color: colors.ink, fontWeight: "500" },
});
