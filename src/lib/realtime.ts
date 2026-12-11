import Pusher from "pusher";

// Instant delivery through Pusher Channels (or any Pusher-compatible server, such as
// a self-hosted Soketi on a VPS). Messages are always saved in the database first;
// this only tells open pages to fetch them. Without the settings below the chat still
// works, and pages check for new messages every few seconds instead.
//
//   PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER   from the Pusher dashboard
//   PUSHER_HOST, PUSHER_PORT, PUSHER_TLS=false                 only for a self-hosted server

export type RealtimeConfig = {
  key: string;
  cluster: string;
  host?: string;
  port?: number;
  tls: boolean;
};

export function realtimeConfig(): RealtimeConfig | null {
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER, PUSHER_HOST, PUSHER_PORT, PUSHER_TLS } = process.env;
  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET) return null;
  return {
    key: PUSHER_KEY,
    cluster: PUSHER_CLUSTER || "mt1",
    ...(PUSHER_HOST && { host: PUSHER_HOST, port: PUSHER_PORT ? Number(PUSHER_PORT) : undefined }),
    tls: PUSHER_TLS !== "false",
  };
}

let client: Pusher | null = null;

function server(): Pusher | null {
  const config = realtimeConfig();
  if (!config) return null;
  if (!client) {
    const base = {
      appId: process.env.PUSHER_APP_ID!,
      key: config.key,
      secret: process.env.PUSHER_SECRET!,
      useTLS: config.tls,
      timeout: 5000,
    };
    client = config.host
      ? new Pusher({ ...base, host: config.host, port: config.port ? String(config.port) : undefined })
      : new Pusher({ ...base, cluster: config.cluster });
  }
  return client;
}

// Each person listens on their own private channel, so one connection covers the
// inbox badge and every open conversation.
export function userChannel(userId: string) {
  return `private-user-${userId}`;
}

// Never fails the action that caused it: a missed push is caught by polling.
export async function publish(userIds: string[], event: string, data: Record<string, string>) {
  const pusher = server();
  if (!pusher || !userIds.length) return;
  try {
    await pusher.trigger(userIds.map(userChannel), event, data);
  } catch (error) {
    console.error("Realtime publish failed", error);
  }
}

export function authorizeChannel(socketId: string, channel: string) {
  return server()?.authorizeChannel(socketId, channel) ?? null;
}
