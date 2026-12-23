import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, request } from "./api";
import { clearToken, loadToken, saveToken } from "./storage";
import type { Me } from "./types";

type Session = {
  ready: boolean;
  user: Me | null;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  // Calls the API as the signed-in person. A "signed out" answer clears the session,
  // which sends the app back to the sign-in screen.
  call: <T>(path: string, body?: unknown) => Promise<T>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Me | null>(null);

  useEffect(() => {
    (async () => {
      const saved = await loadToken();
      if (saved) {
        try {
          const { user } = await request<{ user: Me }>("/me", { token: saved });
          setToken(saved);
          setUser(user);
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) await clearToken();
          // Offline at start: keep the token, so the next try works once online.
          else setToken(saved);
        }
      }
      setReady(true);
    })();
  }, []);

  const signOutLocal = useCallback(async () => {
    await clearToken();
    setToken(null);
    setUser(null);
  }, []);

  const call = useCallback(
    async <T,>(path: string, body?: unknown) => {
      try {
        return await request<T>(path, { token, body });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await signOutLocal();
        throw error;
      }
    },
    [token, signOutLocal],
  );

  const value = useMemo<Session>(
    () => ({
      ready,
      user,
      call,
      async signIn(identifier, password) {
        const result = await request<{ token: string; user: Me }>("/login", { body: { identifier, password } });
        await saveToken(result.token);
        setToken(result.token);
        setUser(result.user);
      },
      async signOut() {
        if (token) await request("/logout", { token, body: {} }).catch(() => undefined);
        await signOutLocal();
      },
    }),
    [ready, user, call, token, signOutLocal],
  );

  // Signed in from storage while offline: fetch the profile once a call works.
  useEffect(() => {
    if (ready && token && !user)
      request<{ user: Me }>("/me", { token }).then(
        (r) => setUser(r.user),
        () => undefined,
      );
  }, [ready, token, user]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession outside SessionProvider");
  return session;
}
