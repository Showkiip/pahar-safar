import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { RequestCard } from "@/components/request-card";
import { colors } from "@/components/theme";
import { Badge, Button, Empty, Heading, Loading, Muted, Notice, Screen } from "@/components/ui";
import { useSession } from "@/lib/session";
import type { TouristList, VendorList } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function Home() {
  const { user } = useSession();
  const { data, error, refreshing, refresh } = useLoad<TouristList | VendorList>("/requests");
  if (!data)
    return error ? (
      <Screen onRefresh={refresh}>
        <Notice tone="error">{error}</Notice>
      </Screen>
    ) : (
      <Loading />
    );
  return data.mode === "tourist" ? (
    <TouristHome data={data} error={error} refreshing={refreshing} refresh={refresh} name={user?.name ?? ""} />
  ) : (
    <VendorHome data={data} error={error} refreshing={refreshing} refresh={refresh} />
  );
}

type Common = { error: string; refreshing: boolean; refresh: () => void };

function TouristHome({ data, error, refreshing, refresh, name }: Common & { data: TouristList; name: string }) {
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Text style={{ fontSize: 22, fontWeight: "700", color: colors.ink }}>Hi {name.split(" ")[0]} 👋</Text>
      <Muted>Post your trip once. Verified companies and guides reply with prices, and you pick the best one.</Muted>
      <Button title="Post a new trip" icon="add" onPress={() => router.push("/post")} style={{ marginTop: 4 }} />
      {error ? <Notice tone="error">{error}</Notice> : null}

      {data.requests.length === 0 ? (
        <Empty icon="map-outline" title="No trips yet" text="Your trips and the offers you get will show here." />
      ) : (
        <>
          <Heading>Your trips</Heading>
          {data.requests.map((r) => (
            <RequestCard
              key={r.id}
              request={r}
              onPress={() => router.push({ pathname: "/request/[id]", params: { id: r.id } })}
              extra={
                <View style={{ marginTop: 10 }}>
                  <Badge
                    label={r.offerCount === 0 ? "No offers yet" : `${r.offerCount} ${r.offerCount === 1 ? "offer" : "offers"}`}
                    tone={r.offerCount ? "amber" : "gray"}
                  />
                </View>
              }
            />
          ))}
        </>
      )}
    </Screen>
  );
}

function VendorHome({ data, error, refreshing, refresh }: Common & { data: VendorList }) {
  const [tab, setTab] = useState<"open" | "offered">("open");
  const list = tab === "open" ? data.open : data.offered;
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View style={{ flexDirection: "row", backgroundColor: "#e9ebed", borderRadius: 12, padding: 4 }}>
        {(
          [
            ["open", `New requests (${data.open.length})`],
            ["offered", `My offers (${data.offered.length})`],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            onPress={() => setTab(key)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 9,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: tab === key ? "#fff" : "transparent",
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: "700", color: tab === key ? colors.accentDark : colors.muted }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!data.approved && <Notice tone="warn">Your business is waiting for approval. You can send offers once an admin approves it.</Notice>}
      {data.approved && !data.canSeeRequests && <Notice tone="warn">Add a live listing on the website to start getting requests.</Notice>}

      {list.length === 0 ? (
        tab === "open" ? (
          <Empty
            icon="briefcase-outline"
            title="No new requests right now"
            text="Pull down to check again. We also tell you when a new one comes in."
          />
        ) : (
          <Empty icon="pricetag-outline" title="No offers yet" text="Open a request and send your price." />
        )
      ) : (
        list.map((r) => (
          <RequestCard
            key={r.id}
            request={r}
            onPress={() => router.push({ pathname: "/request/[id]", params: { id: r.id } })}
            extra={
              "myOffer" in r ? (
                <View style={{ marginTop: 10, flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>
                    {(r as VendorList["offered"][number]).myOffer.priceLabel}
                  </Text>
                  <Badge
                    label={(r as VendorList["offered"][number]).myOffer.statusLabel}
                    tone={(r as VendorList["offered"][number]).myOffer.status === "ACCEPTED" ? "green" : "gray"}
                  />
                </View>
              ) : r.note ? (
                <Muted style={{ marginTop: 8 }}>{r.note.length > 120 ? `${r.note.slice(0, 120)}…` : r.note}</Muted>
              ) : null
            }
          />
        ))
      )}
    </Screen>
  );
}
