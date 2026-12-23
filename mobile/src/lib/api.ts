// Talks to the Pahar Safar website. Set EXPO_PUBLIC_API_URL in mobile/.env.local, for
// example https://paharsafar.com, or http://<your computer's IP>:3000 while testing
// on a phone on the same Wi-Fi.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  options: { token?: string | null; method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  // A FormData body (with a file) goes as multipart; anything else as JSON.
  const form = typeof FormData !== "undefined" && options.body instanceof FormData;
  try {
    response = await fetch(`${API_URL}/api/mobile${path}`, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined && !form ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : form ? (options.body as FormData) : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError("No connection. Check your internet and try again.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error ?? "Something went wrong. Please try again.", response.status, data?.fieldErrors ?? {});
  }
  return data as T;
}
