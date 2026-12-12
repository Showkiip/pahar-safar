import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, Text } from "react-native";
import { API_URL } from "@/lib/api";
import type { ItineraryPdf } from "@/lib/types";
import { colors } from "./theme";

// Opens the vendor's PDF plan in the phone's browser or PDF viewer.
export function ItineraryPdfButton({ pdf }: { pdf: ItineraryPdf }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open the day-by-day plan PDF, ${pdf.name}`}
      onPress={() => Linking.openURL(`${API_URL}${pdf.url}`)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 44,
        marginTop: 10,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: pressed ? colors.accentSoft : colors.card,
      })}
    >
      <Ionicons name="document-text-outline" size={20} color={colors.accentDark} />
      <Text style={{ flex: 1, fontSize: 15, fontWeight: "700", color: colors.accentDark }} numberOfLines={1}>
        {`Day-by-day plan (PDF): ${pdf.name}`}
      </Text>
      <Ionicons name="open-outline" size={18} color={colors.muted} />
    </Pressable>
  );
}
