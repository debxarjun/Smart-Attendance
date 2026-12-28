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
  return Boolean(process.env.NEXT_PUBLIC_API_URL?.trim());
}

export function absoluteApiUrl(path: string) {
  const configuredUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const baseUrl = configuredUrl || (process.env.NODE_ENV === "development" ? "http://localhost:8000" : null);
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured. Set it to the public attendance API origin.");
  }
  return `${baseUrl.replace(/\\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}
