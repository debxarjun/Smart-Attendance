import { absoluteApiUrl } from "@/lib/utils";

export type ApiUser = {
  id: string;
  externalId: string;
  name: string;
  email: string;
  role: "ADMIN" | "USER";
  department?: { id: string; name: string; code: string } | null;
};

export async function apiFetch<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const response = await fetch(absoluteApiUrl(`/api${path}`), {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers
    },
    cache: "no-store"
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function loginWithPassword(email: string, password: string) {
  return apiFetch<{ access_token: string; user: ApiUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}
