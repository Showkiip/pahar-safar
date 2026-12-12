import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ApiError } from "./api";
import { useSession } from "./session";

// Loads an API path whenever the screen comes into view, with pull-to-refresh.
export function useLoad<T>(path: string) {
  const { call } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(
    async (pull = false) => {
      if (pull) setRefreshing(true);
      try {
        setData(await call<T>(path));
        setError("");
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Could not load. Pull down to try again.");
      } finally {
        loaded.current = true;
        setRefreshing(false);
      }
    },
    [call, path],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { data, error, refreshing, reload: load, refresh: () => load(true) };
}
