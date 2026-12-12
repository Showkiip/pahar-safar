import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, Tabs } from "expo-router";
import { Platform } from "react-native";
import { colors } from "@/components/theme";
import { Loading } from "@/components/ui";
import { useSession } from "@/lib/session";

export default function TabsLayout() {
  const { ready, user } = useSession();
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  const vendor = user.mode === "vendor";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarLabelStyle: { fontWeight: "600" },
        // Phones add their own bottom inset; the web preview needs the room set here.
        tabBarStyle: Platform.OS === "web" ? { height: 64, paddingBottom: 8 } : undefined,
        headerTitleStyle: { color: colors.ink, fontWeight: "700" },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: vendor ? "Find work" : "My trips",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name={vendor ? "briefcase-outline" : "map-outline"} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="post"
        options={{
          title: "Post a trip",
          href: vendor ? null : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="add-circle-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
