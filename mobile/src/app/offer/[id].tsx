import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { colors } from "@/components/theme";
import { Button, Card, Chip, ErrorText, Field, Label, Loading, Muted, Notice, Screen } from "@/components/ui";
import { RequestDetails } from "@/components/request-details";
import { ApiError } from "@/lib/api";
import { digitsOnly, rupees } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { VendorView } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

// A vendor's price for a request: send a new one or change the one they sent.
export default function OfferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error: loadError } = useLoad<VendorView>(`/requests/${id}`);
  if (!data)
    return loadError ? (
      <Screen>
        <Notice tone="error">{loadError}</Notice>
      </Screen>
    ) : (
      <Loading />
    );
  if (data.as !== "vendor" || !data.canOffer) {
    return (
      <Screen>
        <Notice tone="warn">This request is not taking offers from you right now.</Notice>
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }
  return <OfferForm id={id} data={data} />;
}

function OfferForm({ id, data }: { id: string; data: VendorView }) {
  const { call } = useSession();
  // Changing an offer starts from the one already sent.
  const mine = data.myOffer?.status === "ACTIVE" ? data.myOffer : null;
  const [price, setPrice] = useState(mine ? String(mine.price) : "");
  const [note, setNote] = useState(mine?.note ?? "");
  const [itinerary, setItinerary] = useState(mine?.itinerary ?? "");
  const [listingId, setListingId] = useState(mine?.listingId ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fixed = (key: string) => setErrors((all) => (all[key] ? Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)) : all));

  async function submit() {
    setBusy(true);
    setError("");
    setErrors({});
    try {
      await call(`/requests/${id}/offer`, { price: digitsOnly(price), note, itinerary, listingId });
      router.back();
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fieldErrors);
        setError(e.message);
      } else setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <RequestDetails request={data.request} typical={data.typical} />
      <Card>
        <Field
          label="Your total price"
          value={price}
          onChangeText={(text) => {
            setPrice(digitsOnly(text));
            fixed("price");
          }}
          keyboardType="number-pad"
          placeholder="e.g. 120000"
          hint={price ? `${rupees(price)} for the whole trip` : "In rupees, for the whole trip and every person."}
          error={errors.price}
          style={{ fontSize: 20, fontWeight: "700" }}
        />
        {!data.needsItinerary && data.listings.length > 0 && (
          <View style={{ marginBottom: 16 }}>
            <Label>Which of your listings?</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Chip label="Custom offer" selected={!listingId} onPress={() => setListingId("")} />
              {data.listings.map((l) => (
                <Chip key={l.id} label={l.title} selected={listingId === l.id} onPress={() => setListingId(l.id)} />
              ))}
            </View>
            <ErrorText>{errors.listingId}</ErrorText>
          </View>
        )}
        <Field
          label="Message to the traveller"
          value={note}
          onChangeText={(text) => {
            setNote(text);
            fixed("note");
          }}
          multiline
          maxLength={600}
          placeholder="What is included, the vehicle or hotel, and why they should pick you."
          hint="No phone numbers, emails or links. They are shared after booking."
          error={errors.note}
        />
        {data.needsItinerary && (
          <Field
            label="Day-by-day plan"
            value={itinerary}
            onChangeText={(text) => {
              setItinerary(text);
              fixed("itinerary");
            }}
            multiline
            maxLength={3000}
            style={{ minHeight: 180 }}
            placeholder={"Day 1: Islamabad to Naran, stay at …\nDay 2: Babusar Top to Hunza …\nDay 3: …"}
            hint="Required for complete tours. One line per day."
            error={errors.itinerary}
          />
        )}
      </Card>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button
        title={data.myOffer?.status === "ACTIVE" ? "Update my offer" : "Send offer"}
        icon="paper-plane"
        onPress={submit}
        loading={busy}
      />
      <Muted style={{ textAlign: "center", color: colors.muted }}>
        The traveller sees your business name, level and rating with your price.
      </Muted>
    </Screen>
  );
}
