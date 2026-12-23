import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Options } from "@/lib/types";
import { colors } from "./theme";
import { Button, styles } from "./ui";

type City = Options["cities"][number];

// A searchable list of towns. With `max` above 1 several can be ticked (complete tours).
export function CityPicker({
  visible,
  cities,
  selected,
  max,
  title,
  onClose,
  onChange,
}: {
  visible: boolean;
  cities: City[];
  selected: string[];
  max: number;
  title: string;
  onClose: () => void;
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? cities.filter((c) => c.name.toLowerCase().includes(q) || c.region?.toLowerCase().includes(q)) : cities;
  }, [cities, query]);
  const multi = max > 1;

  function toggle(id: string) {
    if (!multi) {
      onChange([id]);
      onClose();
      return;
    }
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else if (selected.length < max) onChange([...selected, id]);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        <View style={{ flexDirection: "row", alignItems: "center", padding: 16, paddingBottom: 8, gap: 8 }}>
          <Text style={{ flex: 1, fontSize: 20, fontWeight: "700", color: colors.ink }}>{title}</Text>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ padding: 6 }}>
            <Ionicons name="close" size={28} color={colors.ink} />
          </Pressable>
        </View>
        {multi && (
          <Text style={{ paddingHorizontal: 16, color: colors.muted, fontSize: 14 }}>
            {selected.length} of {max} chosen. Tap them in the order you want to visit.
          </Text>
        )}
        <View style={{ padding: 16, paddingBottom: 8 }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search a town or area"
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            autoCorrect={false}
          />
        </View>
        <FlatList
          data={shown}
          keyExtractor={(c) => c.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const position = selected.indexOf(item.id);
            const on = position >= 0;
            return (
              <Pressable
                accessibilityRole={multi ? "checkbox" : "button"}
                accessibilityState={{ checked: on }}
                onPress={() => toggle(item.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.line,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, color: colors.ink, fontWeight: on ? "700" : "400" }}>{item.name}</Text>
                  {item.region && <Text style={{ fontSize: 13, color: colors.muted }}>{item.region}</Text>}
                </View>
                {on &&
                  (multi ? (
                    <View
                      style={{
                        backgroundColor: colors.accent,
                        borderRadius: 999,
                        width: 26,
                        height: 26,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ color: "#fff", fontWeight: "700" }}>{position + 1}</Text>
                    </View>
                  ) : (
                    <Ionicons name="checkmark" size={24} color={colors.accent} />
                  ))}
              </Pressable>
            );
          }}
          ListEmptyComponent={<Text style={{ padding: 16, color: colors.muted }}>No town matches “{query}”.</Text>}
        />
        {multi && (
          <View style={{ padding: 16 }}>
            <Button title={selected.length ? `Done (${selected.length})` : "Done"} onPress={onClose} />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
