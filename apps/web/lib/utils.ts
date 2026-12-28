import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function isApiConfigured() {
  // In Vercel production the browser uses the same-origin route, which forwards
  // requests through the ATTENDANCE_API_URL service binding.
  return Boolean(process.env.NEXT_PUBLIC_API_URL?.trim()) || process.env.NODE_ENV === "production";
}

function trimTrailingSlashes(value: string) {
  return value.replace(new RegExp("/+$"), "");
}

export function absoluteApiUrl(path: string) {
  const apiPath = path.startsWith("/") ? path : `/${path}`;
  const serviceUrl = typeof window === "undefined" ? process.env.ATTENDANCE_API_URL?.trim() : undefined;

  if (serviceUrl) {
    return `${trimTrailingSlashes(serviceUrl)}${apiPath}`;
  }

  const configuredUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const baseUrl =
    configuredUrl ||
    (process.env.NODE_ENV === "development" ? "http://localhost:8000" : "/api/backend");

  // Browser requests go through the Next.js route, which forwards them to the private API service.
  if (baseUrl.startsWith("/")) {
    const browserPath = apiPath.startsWith("/api/") ? apiPath.slice(4) : apiPath;
    return `${trimTrailingSlashes(baseUrl)}${browserPath}`;
  }

  return `${trimTrailingSlashes(baseUrl)}${apiPath}`;
}
