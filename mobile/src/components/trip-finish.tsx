import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ApiError } from "@/lib/api";
import { confirm } from "@/lib/confirm";
import { useSession } from "@/lib/session";
import type { TripBooking } from "@/lib/types";
import { colors } from "./theme";
import { Button, Card, ErrorText, Field, Heading, Label, Muted, Notice } from "./ui";

// Finishing a trip takes both sides: the vendor marks it done, the traveller confirms,
// and then the traveller rates it. Shown under the trip once it is booked.

function usePost(onDone: () => void) {
  const { call } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  async function post(path: string, body: Record<string, string> = {}) {
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      await call(path, body);
      onDone();
    } catch (e) {
      if (e instanceof ApiError) {
        setFieldErrors(e.fieldErrors);
        setError(Object.keys(e.fieldErrors).length ? "" : e.message);
      } else setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, fieldErrors, post };
}

export function TravellerFinish({ booking, vendorName, onChanged }: { booking: TripBooking; vendorName: string; onChanged: () => void }) {
  const { busy, error, post } = usePost(onChanged);

  if (booking.inDispute) {
    return <Notice tone="warn">You reported a problem with this trip. Pahar Safar is looking into it and will contact you.</Notice>;
  }
  if (booking.status === "COMPLETED") {
    return (
      <>
        {booking.resolutionNote ? (
          <Notice tone="info">{`Pahar Safar looked into your report and marked the trip as completed: ${booking.resolutionNote}`}</Notice>
        ) : null}
        {booking.reviewed ? (
          <Notice tone="good">Trip completed. Thank you for your review!</Notice>
        ) : (
          <ReviewForm bookingId={booking.id} vendorName={vendorName} onChanged={onChanged} />
        )}
      </>
    );
  }
  if (booking.status === "CANCELLED" && booking.resolutionNote) {
    return <Notice tone="error">{`Pahar Safar cancelled this trip after your report: ${booking.resolutionNote}`}</Notice>;
  }
  if (booking.status !== "CONFIRMED" || !booking.canConfirm) return null;

  async function confirmDone() {
    const yes = await confirm(
      "Was the trip completed?",
      "Confirm only if the trip took place. The booking is then completed and you can rate it.",
      "Yes, completed",
    );
    if (yes) post(`/bookings/${booking.id}/complete`);
  }

  return (
    <Card style={{ borderColor: colors.lake, borderWidth: 2 }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        <Ionicons name="flag-outline" size={24} color={colors.lakeDark} />
        <View style={{ flex: 1 }}>
          <Heading>{booking.doneByVendor ? `${vendorName} says the trip is done` : "Is your trip finished?"}</Heading>
          <Muted style={{ marginTop: 4 }}>
            {booking.doneByVendor
              ? `Please confirm the trip was completed. If you do not answer, it completes on its own on ${booking.autoCompleteOn}.`
              : "Once you confirm, the trip is completed and you can rate it."}
          </Muted>
        </View>
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button title="Yes, the trip is completed" icon="checkmark-circle" onPress={confirmDone} loading={busy} style={{ marginTop: 12 }} />
      {booking.canReport ? <ReportProblem bookingId={booking.id} onChanged={onChanged} /> : null}
    </Card>
  );
}

// Instead of confirming, the traveller can say the trip did not go as agreed. It then
// does not complete on its own, and Pahar Safar looks into it.
function ReportProblem({ bookingId, onChanged }: { bookingId: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, error, fieldErrors, post } = usePost(onChanged);

  if (!open) {
    return <Button title="Report a problem" variant="danger" icon="alert-circle-outline" onPress={() => setOpen(true)} style={{ marginTop: 8 }} />;
  }
  return (
    <View style={{ marginTop: 16 }}>
      <Field
        label="What went wrong?"
        value={reason}
        onChangeText={setReason}
        multiline
        maxLength={500}
        hint="For example, what was missing or different from the offer. The trip then does not complete on its own."
        placeholder="Describe the problem"
        error={fieldErrors.reason}
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {/* Stacked full width, like the buttons above, so each label stays on one line on small phones. */}
      <View style={{ gap: 8 }}>
        <Button title="Send report" variant="danger" icon="send" onPress={() => post(`/bookings/${bookingId}/report`, { reason })} loading={busy} />
        <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} />
      </View>
    </View>
  );
}

function ReviewForm({ bookingId, vendorName, onChanged }: { bookingId: string; vendorName: string; onChanged: () => void }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const { busy, error, fieldErrors, post } = usePost(onChanged);
  return (
    <Card>
      <Heading>{`Rate your trip with ${vendorName}`}</Heading>
      <Muted style={{ marginTop: 4, marginBottom: 12 }}>Your rating helps other travellers choose.</Muted>
      <Label>Rating</Label>
      <View style={{ flexDirection: "row", gap: 6 }} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityState={{ checked: rating === n }}
            accessibilityLabel={`${n} ${n === 1 ? "star" : "stars"}`}
            onPress={() => setRating(n)}
            hitSlop={4}
            style={{ padding: 4 }}
          >
            <Ionicons name={n <= rating ? "star" : "star-outline"} size={34} color={n <= rating ? colors.sun : colors.border} />
          </Pressable>
        ))}
      </View>
      <ErrorText>{fieldErrors.rating}</ErrorText>
      <View style={{ height: 12 }} />
      <Field
        label="Your review"
        value={text}
        onChangeText={setText}
        multiline
        maxLength={2000}
        placeholder="How was the guide, the transport and the hotels?"
        error={fieldErrors.text}
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button
        title="Post review"
        icon="star"
        onPress={() => post(`/bookings/${bookingId}/review`, { rating: String(rating), text })}
        loading={busy}
      />
    </Card>
  );
}

export function VendorFinish({ booking, onChanged }: { booking: TripBooking; onChanged: () => void }) {
  const { busy, error, post } = usePost(onChanged);

  if (booking.inDispute) {
    return (
      <Notice tone="warn">The traveller reported a problem with this trip. Pahar Safar is looking into it and may contact you. It does not complete on its own.</Notice>
    );
  }
  if (booking.status === "CANCELLED" && booking.resolutionNote) {
    return <Notice tone="error">{`Pahar Safar cancelled this trip after the traveller's report: ${booking.resolutionNote}`}</Notice>;
  }
  if (booking.status === "COMPLETED" && booking.resolutionNote) {
    return <Notice tone="good">{`Pahar Safar resolved the traveller's report: the trip is completed. ${booking.resolutionNote}`}</Notice>;
  }
  if (booking.status === "COMPLETED") {
    return <Notice tone="good">{booking.reviewed ? "Trip completed. The traveller left a review." : "Trip completed. The traveller is asked to leave a review."}</Notice>;
  }
  if (booking.status !== "CONFIRMED") return null;
  if (booking.doneByVendor) {
    return (
      <Notice tone="info">
        <Text style={{ fontSize: 15, lineHeight: 21, color: colors.accentDark }}>
          <Text style={{ fontWeight: "700" }}>Marked as done. </Text>
          {`Waiting for the traveller to confirm. It completes on its own on ${booking.autoCompleteOn}.`}
        </Text>
      </Notice>
    );
  }
  if (!booking.canMarkDone) return null;

  async function markDone() {
    const yes = await confirm(
      "Is this trip done?",
      "The traveller is asked to confirm it was completed, and then to rate it. If they do not answer, it completes on its own after 7 days.",
      "Mark as done",
    );
    if (yes) post(`/bookings/${booking.id}/done`);
  }

  return (
    <Card style={{ borderColor: colors.lake, borderWidth: 2 }}>
      <Heading>Is the trip finished?</Heading>
      <Muted style={{ marginTop: 4 }}>Mark it as done. The traveller confirms it, and can then leave you a review.</Muted>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button title="Mark trip as done" icon="flag" onPress={markDone} loading={busy} style={{ marginTop: 12 }} />
    </Card>
  );
}
