import { Alert, Platform } from "react-native";

// A yes/no question before an action that cannot be undone. Alert does not show
// in the web preview, so that uses the browser's confirm box.
export function confirm(title: string, message: string, yes: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? true);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: yes, onPress: () => resolve(true) },
    ]),
  );
}
