import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ItineraryPdfButton } from "@/components/itinerary-pdf";
import { Questions } from "@/components/questions";
import { RequestDetails } from "@/components/request-details";
import { TravellerFinish, VendorFinish } from "@/components/trip-finish";
import { colors } from "@/components/theme";
import { offerTone } from "@/components/request-card";
import { Avatar, Badge, Button, Card, Empty, Heading, Loading, Muted, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { openRequestChat } from "@/lib/chat";
import { confirm } from "@/lib/confirm";
import { useSession } from "@/lib/session";
import type { TouristOffer, TouristView, VendorView } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function RequestScreen() {
  const { id, posted } = useLocalSearchParams<{ id: string; posted?: string }>();
  const { data, error, refreshing, refresh, reload } = useLoad<TouristView | VendorView>(`/requests/${id}`);
  if (!data)
    return error ? (
      <Screen>
        <Notice tone="error">{error}</Notice>
      </Screen>
    ) : (
      <Loading />
    );
  return (
    <>
      <Stack.Screen
        options={{ title: data.as === "tourist" ? "Your trip" : "Request", headerLeft: router.canGoBack() ? undefined : HomeButton }}
      />
      {data.as === "tourist" ? (
        <TouristScreen view={data} posted={posted === "1"} refreshing={refreshing} refresh={refresh} reload={() => reload()} />
      ) : (
        <VendorScreen view={data} refreshing={refreshing} refresh={refresh} reload={() => reload()} />
      )}
    </>
  );
}

// Opened from a link with nothing to go back to: offer the way home instead.
function HomeButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Home"
      onPress={() => router.replace("/home")}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, minHeight: 44 }}
    >
      <Ionicons name="chevron-back" size={24} color={colors.accentDark} />
      <Text style={{ fontSize: 16, color: colors.accentDark, fontWeight: "600" }}>Home</Text>
    </Pressable>
  );
}

type Props<V> = { view: V; refreshing: boolean; refresh: () => void; reload: () => void };

function useAction(reload: () => void) {
  const { call } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function run(key: string, path: string) {
    setBusy(key);
    setError("");
    try {
      await call(path, {});
      reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  async function chat(key: string, requestId: string, vendorId?: string) {
    setBusy(key);
    setError("");
    try {
      await openRequestChat(call, requestId, vendorId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not open the chat. Please try again.");
    } finally {
      setBusy(null);
    }
  }
  return { busy, error, run, chat };
}

function TouristScreen({ view, posted, refreshing, refresh, reload }: Props<TouristView> & { posted: boolean }) {
  const { request, offers } = view;
  const action = useAction(reload);
  const accepted = offers.find((o) => o.status === "ACCEPTED");

  async function accept(offer: TouristOffer) {
    const yes = await confirm(
      `Book with ${offer.vendorName}?`,
      `${offer.priceLabel} for your trip. The other offers will be declined and ${offer.vendorName} gets your phone number.`,
      "Book now",
    );
    if (yes) action.run(offer.id, `/offers/${offer.id}/accept`);
  }

  async function close() {
    const yes = await confirm(
      "Close this request?",
      "Vendors can no longer send offers, and waiting offers are declined.",
      "Close request",
    );
    if (yes) action.run("close", `/requests/${request.id}/close`);
  }

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {posted && request.state === "OPEN" && offers.length === 0 && (
        <Notice tone="good">
          Your trip is posted! Verified vendors are being told now. Offers usually arrive within a few hours. Pull down to refresh.
        </Notice>
      )}
      {accepted && view.booking && <TravellerFinish booking={view.booking} vendorName={accepted.vendorName} onChanged={reload} />}
      {accepted && view.booking?.status === "CONFIRMED" && (
        <Notice tone="good">
          {`Booked with ${accepted.vendorName} for ${accepted.priceLabel}. They have your phone number (${view.contactPhone}) and will contact you. You can also see the booking on the website.`}
        </Notice>
      )}
      {action.error ? <Notice tone="error">{action.error}</Notice> : null}

      <RequestDetails request={request} typical={view.typical} inDispute={view.booking?.status === "DISPUTED"} />

      <Questions questions={view.questions} as="tourist" requestId={request.id} onChange={reload} />

      <Heading>Offers ({offers.length})</Heading>
      {offers.length === 0 ? (
        <Card>
          <Empty
            icon="hourglass-outline"
            title={request.state === "OPEN" ? "Waiting for offers" : "No offers"}
            text={request.state === "OPEN" ? "We tell you as soon as a vendor sends a price." : "This request is no longer taking offers."}
          />
        </Card>
      ) : (
        <>
          {offers.some((o) => o.canAccept) && (
            <Muted>Compare the offers, then tap “Book this offer” on the one you like. Lowest price is first.</Muted>
          )}
          {offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              busy={action.busy === offer.id}
              onAccept={() => accept(offer)}
              chatBusy={action.busy === `chat-${offer.id}`}
              onMessage={() => action.chat(`chat-${offer.id}`, request.id, offer.vendorId)}
            />
          ))}
        </>
      )}

      {view.canClose && (
        <Button title="Close request" variant="danger" onPress={close} loading={action.busy === "close"} style={{ marginTop: 12 }} />
      )}
    </Screen>
  );
}

function OfferCard({
  offer,
  busy,
  onAccept,
  chatBusy,
  onMessage,
}: {
  offer: TouristOffer;
  busy: boolean;
  onAccept: () => void;
  chatBusy: boolean;
  onMessage: () => void;
}) {
  const [showPlan, setShowPlan] = useState(false);
  const chosen = offer.status === "ACCEPTED";
  return (
    <Card style={chosen ? { borderColor: colors.green, borderWidth: 2 } : undefined}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar name={offer.vendorName} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.ink }} numberOfLines={2}>
            {offer.vendorName}
          </Text>
          <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }} numberOfLines={2}>
            {offer.level}
            {offer.rating !== null && (
              <>
                {" · "}
                <Text style={{ color: colors.sunDark, fontWeight: "700" }}>{`★ ${offer.rating.toFixed(1)}`}</Text>
                {` (${offer.reviewCount} ${offer.reviewCount === 1 ? "review" : "reviews"})`}
              </>
            )}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.accent }}>{offer.priceLabel}</Text>
          {offer.status !== "ACTIVE" && <Badge label={offer.statusLabel} tone={offerTone(offer.status)} />}
        </View>
      </View>

      <Text style={{ fontSize: 15, color: colors.ink, marginTop: 12, lineHeight: 22 }}>{offer.note}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
        <Meta icon="pricetag-outline" text={offer.listingTitle ? offer.listingTitle : "Custom offer for your trip"} />
        {offer.respondsIn ? <Meta icon="time-outline" text={`Replies in ${offer.respondsIn}`} /> : null}
      </View>

      {showPlan && offer.itinerary && (
        <View style={{ backgroundColor: colors.bg, borderRadius: 10, padding: 12, marginTop: 12 }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted, marginBottom: 6 }}>DAY-BY-DAY PLAN</Text>
          <Text style={{ fontSize: 15, color: colors.ink, lineHeight: 23 }}>{offer.itinerary}</Text>
        </View>
      )}
      {offer.itineraryPdf && <ItineraryPdfButton pdf={offer.itineraryPdf} />}

      {(offer.itinerary || offer.canMessage) && (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          {offer.itinerary && (
            <Button
              title={showPlan ? "Hide plan" : "View plan"}
              variant="secondary"
              icon="map-outline"
              onPress={() => setShowPlan((v) => !v)}
              style={{ flex: 1, paddingHorizontal: 10 }}
            />
          )}
          {offer.canMessage && (
            <Button
              title="Chat"
              variant="secondary"
              icon="chatbubble-ellipses-outline"
              onPress={onMessage}
              loading={chatBusy}
              style={{ flex: 1, paddingHorizontal: 10 }}
            />
          )}
        </View>
      )}
      {offer.canAccept && (
        <Button title="Book this offer" icon="checkmark-circle" onPress={onAccept} loading={busy} style={{ marginTop: 8 }} />
      )}
      <Text
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/report/[id]", params: { id: offer.vendorId, name: offer.vendorName } })}
        style={{ fontSize: 13, color: colors.muted, textDecorationLine: "underline", marginTop: 12, alignSelf: "flex-start" }}
      >
        Report this vendor
      </Text>
    </Card>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" }}>
      <Ionicons name={icon} size={15} color={colors.lakeDark} />
      <Text style={{ fontSize: 13, color: colors.muted, flexShrink: 1 }} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function VendorScreen({ view, refreshing, refresh, reload }: Props<VendorView>) {
  const { request, myOffer } = view;
  const action = useAction(reload);

  async function withdraw() {
    if (!myOffer) return;
    const yes = await confirm(
      "Withdraw your offer?",
      "The traveller will no longer see it, and you cannot send another offer for this trip.",
      "Withdraw",
    );
    if (yes) action.run("withdraw", `/offers/${myOffer.id}/withdraw`);
  }

  const openOffer = () => router.push({ pathname: "/offer/[id]", params: { id: request.id } });

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {!view.approved && <Notice tone="warn">Your business is waiting for approval. You can send offers once it is approved.</Notice>}
      {action.error ? <Notice tone="error">{action.error}</Notice> : null}

      {view.booking && <VendorFinish booking={view.booking} onChanged={reload} />}

      <RequestDetails
        request={request}
        typical={view.typical}
        inDispute={view.booking?.status === "DISPUTED"}
        // Only while the offer can still be booked. Once it is, the notice on the offer says
        // where the traveller's phone is; after another offer won, it no longer applies.
        footer={!view.booking && (!myOffer || myOffer.status === "ACTIVE") ? "The traveller's name and phone are shared once they book your offer." : undefined}
      />

      {myOffer && (
        <Card style={myOffer.status === "ACTIVE" ? { borderColor: colors.lake, borderWidth: 2 } : undefined}>
          {myOffer.status === "ACTIVE" && (
            <View style={{ flexDirection: "row", gap: 10, backgroundColor: colors.accentSoft, borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <Ionicons name="checkmark-circle" size={22} color={colors.lakeDark} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "700", color: colors.accent }}>Offer sent</Text>
                <Text style={{ fontSize: 14, color: colors.ink, lineHeight: 20, marginTop: 2 }}>
                  The traveller can see your price. An offer cannot be changed or sent again. We tell you when they decide.
                </Text>
              </View>
            </View>
          )}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Heading>Your offer</Heading>
            <Badge label={myOffer.statusLabel} tone={offerTone(myOffer.status)} />
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink, marginTop: 4 }}>{myOffer.priceLabel}</Text>
          <Text style={{ fontSize: 15, color: colors.ink, marginTop: 8, lineHeight: 22 }}>{myOffer.note}</Text>
          {myOffer.itineraryPdf && <ItineraryPdfButton pdf={myOffer.itineraryPdf} />}
          {myOffer.status === "ACCEPTED" && (
            <View style={{ marginTop: 10 }}>
              <Notice tone="good">{"You won this trip! The booking and the traveller's phone are in Bookings on the website."}</Notice>
            </View>
          )}
          {myOffer.status === "DECLINED" && <Muted style={{ marginTop: 8 }}>The traveller chose another offer this time.</Muted>}
          {myOffer.status === "WITHDRAWN" && (
            <Muted style={{ marginTop: 8 }}>You withdrew this offer. You cannot send another offer for this trip.</Muted>
          )}
          {view.canMessage && (
            <Button
              title="Message the traveller"
              variant="secondary"
              icon="chatbubble-ellipses-outline"
              onPress={() => action.chat("chat", request.id)}
              loading={action.busy === "chat"}
              style={{ marginTop: 8 }}
            />
          )}
          {myOffer.canWithdraw && (
            <Button
              title="Withdraw offer"
              variant="danger"
              onPress={withdraw}
              loading={action.busy === "withdraw"}
              style={{ marginTop: 8 }}
            />
          )}
        </Card>
      )}

      {view.offerBlocked && <Notice tone="warn">{view.offerBlocked}</Notice>}
      {view.canOffer && !myOffer && (
        <>
          <Button title="Send your price" icon="pricetag" onPress={openOffer} />
          {view.offersLeftToday !== null && view.dailyOfferLimit !== null && (
            <Muted style={{ textAlign: "center" }}>{`${view.offersLeftToday} of ${view.dailyOfferLimit} new offers left today`}</Muted>
          )}
        </>
      )}

      {view.canMessage && !myOffer && (
        <Card>
          <Text style={{ fontSize: 15, color: colors.ink, lineHeight: 21 }}>
            Need to know more before you give a price? Ask the traveller in a private chat. Your messages mention this trip.
          </Text>
          <Button
            title="Message the traveller"
            variant="secondary"
            icon="chatbubble-ellipses-outline"
            onPress={() => action.chat("chat", request.id)}
            loading={action.busy === "chat"}
            style={{ marginTop: 10 }}
          />
        </Card>
      )}

      <Questions
        questions={view.questions}
        as="vendor"
        requestId={request.id}
        canAsk={view.canAsk}
        questionsLeft={view.questionsLeft}
        onChange={reload}
      />
    </Screen>
  );
}
