import { router } from "expo-router";
import { Linking, Text, View } from "react-native";
import { colors } from "@/components/theme";
import { Badge, Button, Card, Muted, Notice, Screen } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { useSession } from "@/lib/session";

export default function Account() {
  const { user, signOut } = useSession();
  if (!user) return null;
  const site = user.websiteUrl.replace(/\/$/, "");
  const vendor = user.vendor;

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 999,
              backgroundColor: colors.accentSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 22, fontWeight: "800", color: colors.accentDark }}>
              {(vendor?.displayName ?? user.name).slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.ink }}>{vendor?.displayName ?? user.name}</Text>
            <Muted>{user.email ?? user.phone ?? ""}</Muted>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <Badge label={vendor ? "Vendor" : "Traveller"} tone="blue" />
          {vendor && <Badge label={vendor.approved ? "Approved" : "Waiting for approval"} tone={vendor.approved ? "green" : "amber"} />}
        </View>
      </Card>

      {user.nextStep === "kyc" && <Notice tone="warn">Finish your identity check on the website to post trips.</Notice>}

      <Muted>Bookings, chat, listings and settings are on the website.</Muted>
      <Button
        title="Open my bookings"
        variant="secondary"
        icon="calendar-outline"
        onPress={() => Linking.openURL(`${site}${vendor ? "/vendor/bookings" : "/bookings"}`)}
      />
      <Button title="Messages" variant="secondary" icon="chatbubbles-outline" onPress={() => Linking.openURL(`${site}/messages`)} />
      {vendor && (
        <Button title="My listings" variant="secondary" icon="albums-outline" onPress={() => Linking.openURL(`${site}/vendor/listings`)} />
      )}
      <Button
        title="Sign out"
        variant="danger"
        icon="log-out-outline"
        style={{ marginTop: 16 }}
        onPress={async () => {
          if (await confirm("Sign out?", "You will need your password to sign in again.", "Sign out")) await signOut();
        }}
      />
      <Button title="Delete account" variant="secondary" icon="trash-outline" onPress={() => router.push("/delete-account")} />
    </Screen>
  );
}
