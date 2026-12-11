"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { RealtimeConfig } from "@/lib/realtime";

// Events the chat screen listens for on window.
export const CHAT_EVENT = "chat:message";
export const LIVE_EVENT = "chat:live";

declare global {
  interface Window {
    // Whether the live connection is up, so a chat opened later knows how often to check.
    __chatLive?: boolean;
  }
}

// One live connection per signed-in person, on their own private channel. A new
// message refreshes the sidebar badges and tells an open conversation to fetch.
export function RealtimeListener({ config, userId }: { config: RealtimeConfig | null; userId: string }) {
  const router = useRouter();
  // Compared as text: a refresh hands over an equal but new object, which must not reconnect.
  const settings = config ? JSON.stringify(config) : "";

  useEffect(() => {
    if (!settings) return;
    const config = JSON.parse(settings) as RealtimeConfig;
    let cancelled = false;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let disconnect = () => {};

    const setLive = (live: boolean) => {
      window.__chatLive = live;
      window.dispatchEvent(new CustomEvent(LIVE_EVENT, { detail: live }));
    };

    import("pusher-js").then(({ default: Pusher }) => {
      if (cancelled) return;
      const pusher = new Pusher(config.key, {
        cluster: config.cluster,
        forceTLS: config.tls,
        ...(config.host && {
          wsHost: config.host,
          wsPort: config.port,
          wssPort: config.port,
          enabledTransports: config.tls ? ["wss"] : ["ws"],
        }),
        channelAuthorization: { endpoint: "/api/realtime/auth", transport: "ajax" },
      });
      pusher.connection.bind("state_change", ({ current }: { current: string }) => setLive(current === "connected"));
      const channel = pusher.subscribe(`private-user-${userId}`);
      channel.bind("message", (data: { conversationId?: string }) => {
        window.dispatchEvent(new CustomEvent(CHAT_EVENT, { detail: data.conversationId }));
        // Several messages close together cause one refresh.
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => router.refresh(), 1500);
      });
      disconnect = () => pusher.disconnect();
    });

    return () => {
      cancelled = true;
      clearTimeout(refreshTimer);
      disconnect();
      setLive(false);
    };
  }, [settings, userId, router]);

  return null;
}
