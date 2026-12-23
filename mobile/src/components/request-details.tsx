import { Text, View } from "react-native";
import { dateRange, timeLeft } from "@/lib/format";
import type { RequestSummary } from "@/lib/types";
import { stateTone } from "./request-card";
import { colors } from "./theme";
import { Badge, Card, Muted, Row } from "./ui";

// `inDispute`: the booked trip was reported, so the pill says so instead of "Booked".
export function RequestDetails({
  request,
  typical,
  footer,
  inDispute,
}: {
  request: RequestSummary;
  typical: string | null;
  footer?: string;
  inDispute?: boolean;
}) {
  const left = request.state === "OPEN" ? timeLeft(request.expiresAt) : null;
  return (
    <Card>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        <Text style={{ flex: 1, fontSize: 20, fontWeight: "700", color: colors.ink }}>{request.title}</Text>
        {inDispute ? <Badge label="In dispute" tone="amber" /> : <Badge label={request.stateLabel} tone={stateTone(request.state)} />}
      </View>
      <Row icon="calendar-outline" text={dateRange(request.startDate, request.endDate)} />
      <Row icon="people-outline" text={`${request.people} ${request.people === 1 ? "person" : "people"}`} />
      {request.places.length > 0 && <Row icon="location-outline" text={request.places.join(" → ")} />}
      {request.services.length > 0 && <Row icon="checkmark-circle-outline" text={`Includes: ${request.services.join(", ")}`} />}
      {request.stayLevel && <Row icon="bed-outline" text={`Hotel standard: ${request.stayLevel}`} />}
      <Row icon="wallet-outline" text={request.budgetLabel ? `Budget ${request.budgetLabel}` : "No budget given"} />
      {left && <Row icon="time-outline" text={`Taking offers · ${left}`} />}
      <View style={{ backgroundColor: colors.bg, borderRadius: 10, padding: 12, marginTop: 12 }}>
        <Text style={{ fontSize: 15, color: colors.ink, lineHeight: 22 }}>{request.note}</Text>
      </View>
      {typical && <Muted style={{ marginTop: 10 }}>{typical}</Muted>}
      {footer && <Muted style={{ marginTop: 6 }}>{footer}</Muted>}
    </Card>
  );
}
