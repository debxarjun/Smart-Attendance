import { absoluteApiUrl } from "@/lib/utils";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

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

export type ApiAttendanceRecord = {
  id: string;
  userId: string;
  date: string;
  markedAt: string;
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "MANUAL";
  confidence: number;
  source: string;
  department: string;
  user?: ApiUser | null;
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
    throw new ApiRequestError(message || `Request failed with ${response.status}`, response.status);
  }

  return response.json() as Promise<T>;
}

export async function loginWithPassword(email: string, password: string) {
  return apiFetch<{ access_token: string; user: ApiUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
}

export async function signupWithPassword(input: {
  name: string;
  email: string;
  password: string;
  externalId: string;
  department: string;
}) {
  return apiFetch<{ access_token: string; user: ApiUser }>("/auth/signup", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      email: input.email,
      password: input.password,
      external_id: input.externalId,
      department: input.department
    })
  });
}

export async function getFaceEnrollmentProgress(token: string, userId: string) {
  const query = `?user_id=${encodeURIComponent(userId)}`;
  return apiFetch<{ user_id: string; progress: number; required: number; ready: boolean }>(
    `/faces/progress${query}`,
    undefined,
    token
  );
}

export async function listUsers(token: string, search?: string) {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiFetch<ApiUser[]>(`/users${query}`, undefined, token);
}

export async function listAttendance(token: string) {
  return apiFetch<ApiAttendanceRecord[]>("/attendance?limit=500", undefined, token);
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


