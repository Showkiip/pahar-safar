import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { niceDate } from "@/lib/format";
import { colors } from "./theme";
import { Button, SelectRow } from "./ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const pad = (n: number) => String(n).padStart(2, "0");

// A date row that opens a month calendar. Days before `min` cannot be picked.
export function DateField({
  label,
  value,
  min,
  onChange,
  error,
}: {
  label: string;
  value: string;
  min: string;
  onChange: (day: string) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SelectRow
        label={label}
        value={value ? niceDate(value) : ""}
        placeholder="Choose a date"
        error={error}
        onPress={() => setOpen(true)}
      />
      <CalendarModal visible={open} value={value} min={min} onPick={onChange} onClose={() => setOpen(false)} />
    </>
  );
}

// A month calendar in a sheet from the bottom of the screen.
export function CalendarModal({
  visible,
  value,
  min,
  title,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: string;
  min: string;
  title?: string;
  onPick: (day: string) => void;
  onClose: () => void;
}) {
  const start = value && value >= min ? value : min;
  const [month, setMonth] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const [shownFor, setShownFor] = useState(visible);
  // Each time the sheet opens, show the month of the chosen day (or the first allowed day).
  if (visible !== shownFor) {
    setShownFor(visible);
    if (visible) setMonth({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  }

  const first = new Date(Date.UTC(month.y, month.m, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: count }, (_, i) => `${month.y}-${pad(month.m + 1)}-${pad(i + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  const minMonth = Number(min.slice(0, 4)) * 12 + Number(min.slice(5, 7)) - 1;
  const canGoBack = month.y * 12 + month.m > minMonth;
  const move = (n: number) => setMonth(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }));

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" }}>
        <SafeAreaView
          edges={["bottom"]}
          style={{ backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 }}
        >
          {title && (
            <Text style={{ fontSize: 15, fontWeight: "600", color: colors.muted, textAlign: "center", marginBottom: 4 }}>{title}</Text>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <Pressable
              accessibilityLabel="Previous month"
              disabled={!canGoBack}
              onPress={() => move(-1)}
              style={{ padding: 10, opacity: canGoBack ? 1 : 0.3 }}
            >
              <Ionicons name="chevron-back" size={24} color={colors.ink} />
            </Pressable>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.ink }}>
              {MONTHS[month.m]} {month.y}
            </Text>
            <Pressable accessibilityLabel="Next month" onPress={() => move(1)} style={{ padding: 10 }}>
              <Ionicons name="chevron-forward" size={24} color={colors.ink} />
            </Pressable>
          </View>
          <View style={{ flexDirection: "row" }}>
            {DAYS.map((d) => (
              <Text key={d} style={{ flex: 1, textAlign: "center", color: colors.muted, fontWeight: "600", marginBottom: 6 }}>
                {d}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {cells.map((day, i) => {
              const disabled = !day || day < min;
              const selected = day === value;
              return (
                <View key={day ?? `x${i}`} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 3 }}>
                  {day && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={niceDate(day)}
                      disabled={disabled}
                      onPress={() => {
                        onPick(day);
                        onClose();
                      }}
                      style={{
                        flex: 1,
                        borderRadius: 999,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: selected ? colors.accent : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 16,
                          color: selected ? "#fff" : disabled ? colors.border : colors.ink,
                          fontWeight: selected ? "700" : "400",
                        }}
                      >
                        {Number(day.slice(8))}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
          <Button title="Cancel" variant="secondary" onPress={onClose} style={{ marginTop: 12 }} />
        </SafeAreaView>
      </View>
    </Modal>
  );
}
