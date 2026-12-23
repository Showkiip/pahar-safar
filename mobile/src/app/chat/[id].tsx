import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "@/components/theme";
import { offerTone } from "@/components/request-card";
import { Badge, Loading, Muted, Notice, Screen } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { chatTime } from "@/lib/chat";
import { useSession } from "@/lib/session";
import type { ChatMessage, ChatView } from "@/lib/types";

// How often an open chat checks for new messages.
const POLL_MS = 4000;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { call } = useSession();
  const [chat, setChat] = useState<ChatView["chat"] | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const scroll = useRef<ScrollViewInstance>(null);
  const lastAt = useRef<string | null>(null);
  const insets = useSafeAreaInsets();

  const add = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((current) => {
      const seen = new Set(current.map((m) => m.id));
      const merged = [...current, ...incoming.filter((m) => !seen.has(m.id))];
      lastAt.current = merged[merged.length - 1]?.createdAt ?? lastAt.current;
      return merged;
    });
  }, []);

  useEffect(() => {
    let stopped = false;
    async function load() {
      try {
        const query = lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : "";
        const data = await call<ChatView>(`/chats/${id}${query}`);
        if (stopped) return;
        setChat(data.chat);
        add(data.messages);
        setError("");
      } catch (e) {
        if (!stopped && !lastAt.current) setError(e instanceof ApiError ? e.message : "Could not load the chat.");
      }
    }
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id, call, add]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setSendError("");
    try {
      const { message } = await call<{ message: ChatMessage }>(`/chats/${id}`, { body });
      setText("");
      add([message]);
    } catch (e) {
      setSendError(e instanceof ApiError ? e.message : "The message was not sent. Try again.");
    } finally {
      setSending(false);
    }
  }

  if (!chat)
    return error ? (
      <Screen>
        <Notice tone="error">{error}</Notice>
      </Screen>
    ) : (
      <Loading />
    );

  const about = chat.about;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      <Stack.Screen options={{ title: chat.other }} />

      {/* The trip this chat is about, always in view: dates and people, the price and where the offer stands. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`About this trip: ${about?.title ?? chat.title}. Open the request.`}
        onPress={() => about && router.push({ pathname: "/request/[id]", params: { id: about.requestId } })}
        style={({ pressed }) => ({
          backgroundColor: pressed ? colors.accentSoft : colors.card,
          borderBottomWidth: 1,
          borderColor: colors.line,
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: 12,
        })}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ flex: 1, fontSize: 15, fontWeight: "700", color: colors.ink }} numberOfLines={1}>
            {about ? about.dates : chat.title}
          </Text>
          {about?.offer && <Text style={{ fontSize: 15, fontWeight: "800", color: colors.accent }}>{about.offer.price}</Text>}
          {about && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
          {about?.offer ? (
            <Badge label={about.offer.status} tone={offerTone(about.offer.code)} />
          ) : about ? (
            <Badge label="Enquiry" tone="amber" />
          ) : null}
          <Text style={{ flex: 1, fontSize: 13, color: colors.muted }} numberOfLines={1}>
            {about ? [about.people === 1 ? "1 person" : `${about.people} people`, about.title].join(" · ") : chat.subtitle}
          </Text>
        </View>
      </Pressable>

      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
      >
        {messages.length === 0 ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
            <Ionicons name="chatbubbles-outline" size={40} color={colors.muted} />
            <Muted style={{ textAlign: "center", marginTop: 8 }}>No messages yet. Say hello and ask anything about the trip.</Muted>
          </View>
        ) : (
          messages.map((m) => <Bubble key={m.id} message={m} />)
        )}
      </ScrollView>

      {!chat.contactAllowed && chat.open && (
        <Text style={{ fontSize: 12, color: colors.muted, textAlign: "center", paddingHorizontal: 16, paddingBottom: 4 }}>
          Contact details are shared after booking. Until then, keep phone numbers, emails and links out of the chat.
        </Text>
      )}
      {sendError ? (
        <View style={{ paddingHorizontal: 12 }}>
          <Notice tone="error">{sendError}</Notice>
        </View>
      ) : null}
      {chat.open ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 8,
            padding: 10,
            paddingBottom: 10 + insets.bottom,
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderColor: colors.line,
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Write a message"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={chat.maxLength}
            accessibilityLabel="Message"
            style={{
              flex: 1,
              minHeight: 44,
              maxHeight: 120,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: 22,
              paddingHorizontal: 16,
              paddingTop: 11,
              paddingBottom: 11,
              fontSize: 16,
              color: colors.ink,
              backgroundColor: colors.bg,
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            onPress={send}
            disabled={sending || !text.trim()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: text.trim() ? colors.accent : colors.line,
              opacity: sending ? 0.6 : 1,
            }}
          >
            <Ionicons name="send" size={20} color="#fff" />
          </Pressable>
        </View>
      ) : (
        <View style={{ padding: 14, paddingBottom: 14 + insets.bottom, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.line }}>
          <Muted style={{ textAlign: "center" }}>This request is closed, so this chat is read-only.</Muted>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

function Bubble({ message }: { message: ChatMessage }) {
  const mine = message.mine;
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
      <View
        style={{
          maxWidth: "82%",
          backgroundColor: mine ? colors.accent : colors.card,
          borderWidth: mine ? 0 : 1,
          borderColor: colors.line,
          borderRadius: radius,
          borderBottomRightRadius: mine ? 4 : radius,
          borderBottomLeftRadius: mine ? radius : 4,
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}
      >
        {message.body ? <Text style={{ fontSize: 16, lineHeight: 22, color: mine ? "#fff" : colors.ink }}>{message.body}</Text> : null}
        {message.attachments.map((a, i) => (
          <Text key={i} style={{ fontSize: 14, marginTop: 4, color: mine ? "#fff" : colors.accentDark }}>
            {`📎 ${a.name} (open on the website)`}
          </Text>
        ))}
        <Text style={{ fontSize: 11, marginTop: 2, textAlign: "right", color: mine ? "#c9d8e8" : colors.muted }}>{chatTime(message.createdAt)}</Text>
      </View>
    </View>
  );
}
