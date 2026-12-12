import { me, ok, signedIn } from "@/lib/mobile-api";

export const GET = signedIn(async (user) => ok({ user: me(user) }));
