import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// The sign-in token lives in the phone's keychain. The web preview, used only for
// testing, falls back to localStorage because SecureStore does not run in browsers.
const KEY = "pahar.token";

export async function loadToken() {
  if (Platform.OS === "web") return globalThis.localStorage?.getItem(KEY) ?? null;
  return SecureStore.getItemAsync(KEY);
}

export async function saveToken(token: string) {
  if (Platform.OS === "web") return globalThis.localStorage?.setItem(KEY, token);
  return SecureStore.setItemAsync(KEY, token);
}

export async function clearToken() {
  if (Platform.OS === "web") return globalThis.localStorage?.removeItem(KEY);
  return SecureStore.deleteItemAsync(KEY);
}
