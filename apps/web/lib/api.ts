import { absoluteApiUrl } from "@/lib/utils";

export type ApiUser = {
  id: string;
  externalId: string;
  name: string;
  email: string;
  role: "ADMIN" | "USER";
  title?: string | null;
  phone?: string | null;
  isActive?: boolean;
  department?: { id: string; name: string; code: string } | null;
};

export type CreateUserPayload = {
  name: string;
  email: string;
  externalId: string;
  department: string;
  password: string;
  title?: string;
  phone?: string;
  role?: "ADMIN" | "USER";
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

export async function listUsers(token: string, search?: string) {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiFetch<ApiUser[]>(`/users${query}`, undefined, token);
}

export async function createUser(payload: CreateUserPayload, token: string) {
  return apiFetch<ApiUser>(
    "/users",
    {
      method: "POST",
      body: JSON.stringify({
        name: payload.name,
        email: payload.email,
        password: payload.password,
        external_id: payload.externalId,
        department: payload.department,
        title: payload.title,
        phone: payload.phone,
        role: payload.role ?? "USER"
      })
    },
    token
  );
}
