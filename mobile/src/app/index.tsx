import { Redirect } from "expo-router";
import { Loading } from "@/components/ui";
import { useSession } from "@/lib/session";

export default function Start() {
  const { ready, user } = useSession();
  if (!ready) return <Loading />;
  return <Redirect href={user ? "/home" : "/login"} />;
}
