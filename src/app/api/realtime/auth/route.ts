import { authorizeChannel, userChannel } from "@/lib/realtime";
import { getCurrentUser } from "@/lib/session";

// Pusher asks here before letting a browser listen on a private channel. A person may
// only listen on their own channel.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Forbidden", { status: 403 });

  const form = await request.formData();
  const socketId = String(form.get("socket_id") ?? "");
  const channel = String(form.get("channel_name") ?? "");
  if (channel !== userChannel(user.id) || !/^\d+\.\d+$/.test(socketId)) return new Response("Forbidden", { status: 403 });

  const auth = authorizeChannel(socketId, channel);
  return auth ? Response.json(auth) : new Response("Realtime is not set up", { status: 404 });
}
