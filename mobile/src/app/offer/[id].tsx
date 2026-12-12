import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { ItineraryPdfButton } from "@/components/itinerary-pdf";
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
  // A newly picked PDF plan, and whether to drop the one already attached.
  const [pdf, setPdf] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [removePdf, setRemovePdf] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fixed = (key: string) => setErrors((all) => (all[key] ? Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)) : all));

  async function submit() {
    setBusy(true);
    setError("");
    setErrors({});
    try {
      const fields = { price: digitsOnly(price), note, itinerary, listingId, removeItineraryPdf: removePdf ? "1" : "" };
      if (pdf) {
        // With a file, the offer goes as a multipart form.
        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) form.append(key, value);
        if (Platform.OS === "web" && pdf.file) form.append("itineraryPdf", pdf.file, pdf.name);
        else form.append("itineraryPdf", { uri: pdf.uri, name: pdf.name, type: "application/pdf" } as unknown as Blob);
        await call(`/requests/${id}/offer`, form);
      } else {
        await call(`/requests/${id}/offer`, fields);
      }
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

  async function pickPdf() {
    const result = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > 5 * 1024 * 1024) {
      setErrors((all) => ({ ...all, itineraryPdf: "The PDF is larger than 5 MB. Choose a smaller file." }));
      return;
    }
    setPdf(asset);
    setRemovePdf(false);
    fixed("itineraryPdf");
    fixed("itinerary");
  }

  const currentPdf = mine?.itineraryPdf && !removePdf ? mine.itineraryPdf : null;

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
            hint="Type one line per day, or attach your PDF plan below, or both."
            error={errors.itinerary}
          />
        )}
        {data.needsItinerary && (
          <View style={{ marginBottom: 8 }}>
            <Label>Day-by-day plan as PDF (optional)</Label>
            {pdf ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
                <Ionicons name="document-attach-outline" size={20} color={colors.accentDark} />
                <Text style={{ flex: 1, fontSize: 15, color: colors.ink }} numberOfLines={1}>
                  {pdf.name}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Remove the picked PDF" onPress={() => setPdf(null)} style={{ padding: 10 }}>
                  <Ionicons name="close-circle" size={22} color={colors.muted} />
                </Pressable>
              </View>
            ) : currentPdf ? (
              <>
                <ItineraryPdfButton pdf={currentPdf} />
                <Button title="Remove this PDF" variant="danger" onPress={() => setRemovePdf(true)} style={{ marginTop: 8 }} />
              </>
            ) : null}
            <Button
              title={pdf || currentPdf ? "Choose a different PDF" : "Attach a PDF plan"}
              variant="secondary"
              icon="document-attach-outline"
              onPress={pickPdf}
              style={{ marginTop: 8 }}
            />
            <Muted style={{ marginTop: 4 }}>One PDF, up to 5 MB. Only this traveller sees it. Leave out phone numbers.</Muted>
            <ErrorText>{errors.itineraryPdf}</ErrorText>
          </View>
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
