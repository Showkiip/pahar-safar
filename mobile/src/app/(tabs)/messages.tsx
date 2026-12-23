import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { colors, radius } from "@/components/theme";
import { Empty, Loading, Muted, Notice, Screen } from "@/components/ui";
import { chatTime } from "@/lib/chat";
import type { ChatList } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function Messages() {
  const { data, error, refreshing, refresh } = useLoad<ChatList>("/chats");
  if (!data)
    return error ? (
      <Screen onRefresh={refresh}>
        <Notice tone="error">{error}</Notice>
      </Screen>
    ) : (
      <Loading />
    );
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {data.chats.length === 0 ? (
        <Empty
          icon="chatbubbles-outline"
          title="No messages yet"
          text="Chats about your trips show here. Open a trip request and tap “Message” to start one."
        />
      ) : (
        data.chats.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/chat/[id]", params: { id: c.id } })}
            style={({ pressed }) => ({
              backgroundColor: pressed ? colors.accentSoft : colors.card,
              borderRadius: radius,
              borderWidth: 1,
              borderColor: c.unread ? colors.accent : colors.line,
              padding: 14,
              gap: 2,
            })}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ flex: 1, fontSize: 16, fontWeight: "700", color: colors.ink }} numberOfLines={1}>
                {c.other}
              </Text>
              <Text style={{ fontSize: 12, color: colors.muted }}>{chatTime(c.lastMessageAt)}</Text>
            </View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accentDark }} numberOfLines={1}>
              {c.title}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Muted style={{ flex: 1 }}>
                <Text numberOfLines={1}>{c.preview}</Text>
              </Muted>
              {c.unread > 0 && (
                <View style={{ backgroundColor: colors.accent, borderRadius: 10, minWidth: 20, paddingHorizontal: 6, paddingVertical: 1 }}>
                  <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700", textAlign: "center" }}>{c.unread}</Text>
                </View>
              )}
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
