import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { dateRange, timeLeft } from "@/lib/format";
import type { OfferStatus, RequestSummary } from "@/lib/types";
import { colors } from "./theme";
import { Badge, Row, styles, type Tone } from "./ui";

export function stateTone(state: RequestSummary["state"]): Tone {
  return state === "OPEN" || state === "BOOKED" ? "green" : "gray";
}

// Sent offers are blue, the chosen one green, the rest grey.
export function offerTone(status: OfferStatus): Tone {
  return status === "ACTIVE" ? "blue" : status === "ACCEPTED" ? "green" : "gray";
}

// One request in a list. `extra` shows under the details, such as an offer count.
export function RequestCard({ request, onPress, extra }: { request: RequestSummary; onPress: () => void; extra?: React.ReactNode }) {
  const left = request.state === "OPEN" ? timeLeft(request.expiresAt) : null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.ink }}>{request.title}</Text>
        </View>
        <Badge label={request.stateLabel} tone={stateTone(request.state)} />
      </View>
      <Row icon="calendar-outline" text={dateRange(request.startDate, request.endDate)} />
      <Row
        icon="people-outline"
        text={`${request.people} ${request.people === 1 ? "person" : "people"}${request.budgetLabel ? ` · Budget ${request.budgetLabel}` : ""}`}
      />
      {request.places.length > 0 && <Row icon="location-outline" text={request.places.join(" → ")} />}
      {left && <Row icon="time-outline" text={`Taking offers · ${left}`} />}
      {extra}
      <View style={{ position: "absolute", right: 12, bottom: 14 }}>
        <Ionicons name="chevron-forward" size={20} color={colors.placeholder} />
      </View>
    </Pressable>
  );
}
