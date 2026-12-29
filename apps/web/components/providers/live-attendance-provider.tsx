"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";

import { ApiRequestError, listAttendance } from "@/lib/api";

export const REQUIRED_FACE_SAMPLES = 3;

export type LiveUser = {
  id: string;
  apiUserId?: string;
  name: string;
  externalId: string;
  email: string;
  department: string;
  role: "Admin" | "User";
  phone?: string;
  title?: string;
  samples: number;
  status: "Enrolling" | "Active";
  createdAt: string;
  updatedAt: string;
};

export type LiveAttendanceRecord = {
  id: string;
  userId: string;
  name: string;
  externalId: string;
  department: string;
  date: string;
  time: string;
  status: "Present" | "Late";
  confidence: number;
  emotion?: "Happy" | "Neutral" | "Sad";
  emotionConfidence?: number;
  source: "face" | "manual" | "qr";
  createdAt: string;
};

export type LiveActivity = {
  id: string;
  name: string;
  action: string;
  meta: string;
  createdAt: string;
};

export type LiveNotification = {
  id: string;
  title: string;
  body: string;
  tone: "success" | "warning" | "info" | "danger";
  read: boolean;
  createdAt: string;
};

type LiveState = {
  activeUserId: string | null;
  users: LiveUser[];
  attendance: LiveAttendanceRecord[];
  activities: LiveActivity[];
  notifications: LiveNotification[];
};

type RegisterInput = {
  name: string;
  externalId: string;
  department: string;
  email: string;
  apiUserId?: string;
  title?: string;
  phone?: string;
};

type MarkAttendanceInput = {
  userId: string;
  confidence: number;
  emotion?: "Happy" | "Neutral" | "Sad";
  emotionConfidence?: number;
  source?: "face" | "manual" | "qr";
};

type LiveAttendanceContextValue = LiveState & {
  activeUser: LiveUser | null;
  readyUsers: LiveUser[];
  todayRecords: LiveAttendanceRecord[];
  attendanceSyncStatus: "session-expired" | "unavailable" | null;
  retryAttendanceSync: () => void;
  registerOrUpdateUser: (input: RegisterInput) => LiveUser;
  captureFaceSample: (input: RegisterInput) => LiveUser;
  markAttendance: (input: MarkAttendanceInput) => { record: LiveAttendanceRecord | null; duplicate: boolean; user: LiveUser | null };
  markNotificationsRead: () => void;
  resetLiveData: () => void;
};

const storageKey = "attendly-live-state-v3";

const emptyState: LiveState = {
  activeUserId: null,
  users: [],
  attendance: [],
  activities: [],
  notifications: []
};

const LiveAttendanceContext = createContext<LiveAttendanceContextValue | null>(null);

export function LiveAttendanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LiveState>(emptyState);
  const [hydrated, setHydrated] = useState(false);
  const [attendanceSyncStatus, setAttendanceSyncStatus] = useState<"session-expired" | "unavailable" | null>(null);
  const [attendanceRetry, setAttendanceRetry] = useState(0);
  const { data: session } = useSession();
  const accessToken = (session?.user as { accessToken?: string } | undefined)?.accessToken;

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    window.localStorage.removeItem("attendly-live-state-v1");
    window.localStorage.removeItem("attendly-live-state-v2");
    if (stored) {
      try {
        setState(normalizeState(JSON.parse(stored)));
      } catch {
        setState(emptyState);
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    }
  }, [hydrated, state]);

  useEffect(() => {
    if (!accessToken) return;

    let active = true;
    let authorizationRejected = false;
    const refreshAttendance = async () => {
      if (!active || authorizationRejected) return;
      try {
        const records = await listAttendance(accessToken);
        if (!active) return;
        const attendance: LiveAttendanceRecord[] = records.map((record) => ({
          id: record.id,
          userId: record.userId,
          name: record.user?.name ?? "Unknown user",
          externalId: record.user?.externalId ?? "",
          department: record.department || record.user?.department?.name || "Unassigned",
          date: record.date,
          time: new Date(record.markedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }),
          status: record.status === "LATE" ? "Late" : "Present",
          confidence: record.confidence,
          source: record.source === "manual" || record.source === "qr" ? record.source : "face",
          createdAt: record.markedAt
        }));
        setState((current) => ({ ...current, attendance }));
        setAttendanceSyncStatus(null);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiRequestError && error.status === 401) {
          authorizationRejected = true;
          setAttendanceSyncStatus("session-expired");
          return;
        }
        setAttendanceSyncStatus("unavailable");
      }
    };

    void refreshAttendance();
    const interval = window.setInterval(() => void refreshAttendance(), 20_000);
    window.addEventListener("attendly:attendance-updated", refreshAttendance);
    window.addEventListener("focus", refreshAttendance);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("attendly:attendance-updated", refreshAttendance);
      window.removeEventListener("focus", refreshAttendance);
    };
  }, [accessToken, attendanceRetry]);

  const value = useMemo<LiveAttendanceContextValue>(() => {
    const today = todayKey();
    const readyUsers = state.users.filter((user) => user.samples >= REQUIRED_FACE_SAMPLES && user.status === "Active");
    const activeUser = state.users.find((user) => user.id === state.activeUserId) ?? readyUsers[0] ?? null;
    const todayRecords = state.attendance.filter((record) => record.date === today);

    return {
      ...state,
      activeUser,
      readyUsers,
      todayRecords,
      attendanceSyncStatus,
      retryAttendanceSync() {
        setAttendanceSyncStatus(null);
        setAttendanceRetry((current) => current + 1);
      },
      registerOrUpdateUser(input) {
        let resultUser: LiveUser | null = null;
        setState((current) => {
          const now = new Date().toISOString();
          const existing = current.users.find((user) => user.externalId.toLowerCase() === input.externalId.trim().toLowerCase());
          if (existing) {
            const updatedUser: LiveUser = {
              ...existing,
              name: input.name.trim(),
              apiUserId: input.apiUserId ?? existing.apiUserId,
              email: input.email.trim(),
              department: input.department.trim(),
              title: input.title?.trim(),
              phone: input.phone?.trim(),
              updatedAt: now
            };
            resultUser = updatedUser;
            return {
              ...current,
              activeUserId: updatedUser.id,
              users: [updatedUser, ...current.users.filter((user) => user.id !== existing.id)]
            };
          }

          const createdUser: LiveUser = {
            id: crypto.randomUUID(),
            name: input.name.trim(),
            apiUserId: input.apiUserId,
            externalId: input.externalId.trim(),
            email: input.email.trim(),
            department: input.department.trim(),
            role: "User",
            title: input.title?.trim() || "Registered user",
            phone: input.phone?.trim(),
            samples: 0,
            status: "Enrolling",
            createdAt: now,
            updatedAt: now
          };
          resultUser = createdUser;

          return {
            ...current,
            activeUserId: createdUser.id,
            users: [createdUser, ...current.users],
            activities: [
              makeActivity(createdUser.name, "User profile created", `${createdUser.externalId} in ${createdUser.department}`),
              ...current.activities
            ],
            notifications: [
              makeNotification("New user registered", `${createdUser.name} is ready for face sample capture.`, "info"),
              ...current.notifications
            ]
          };
        });
        if (!resultUser) {
          throw new Error("Unable to register user");
        }
        return resultUser;
      },
      captureFaceSample(input) {
        let capturedUser: LiveUser | null = null;
        setState((current) => {
          const now = new Date().toISOString();
          const normalizedId = input.externalId.trim().toLowerCase();
          const existing = current.users.find((user) => user.externalId.toLowerCase() === normalizedId);
          const baseUser =
            existing ??
            ({
              id: crypto.randomUUID(),
              name: input.name.trim(),
              apiUserId: input.apiUserId,
              externalId: input.externalId.trim(),
              email: input.email.trim(),
              department: input.department.trim(),
              role: "User",
              title: input.title?.trim() || "Registered user",
              phone: input.phone?.trim(),
              samples: 0,
              status: "Enrolling",
              createdAt: now,
              updatedAt: now
            } satisfies LiveUser);

          const nextSamples = Math.min(baseUser.samples + 1, REQUIRED_FACE_SAMPLES);
          const becameActive = baseUser.samples < REQUIRED_FACE_SAMPLES && nextSamples >= REQUIRED_FACE_SAMPLES;
          const updatedUser: LiveUser = {
            ...baseUser,
            name: input.name.trim(),
            apiUserId: input.apiUserId ?? baseUser.apiUserId,
            email: input.email.trim(),
            department: input.department.trim(),
            title: input.title?.trim() || baseUser.title,
            phone: input.phone?.trim() || baseUser.phone,
            samples: nextSamples,
            status: becameActive || nextSamples >= REQUIRED_FACE_SAMPLES ? "Active" : "Enrolling",
            updatedAt: now
          };
          capturedUser = updatedUser;

          const users = [updatedUser, ...current.users.filter((user) => user.id !== baseUser.id)];

          return {
            ...current,
            activeUserId: updatedUser.id,
            users,
            activities: [
              makeActivity(
                updatedUser.name,
                becameActive ? "Face profile activated" : "Face sample captured",
                `${updatedUser.samples}/${REQUIRED_FACE_SAMPLES} samples`
              ),
              ...current.activities
            ],
            notifications: [
              makeNotification(
                becameActive ? "Face profile ready" : "Face sample captured",
                becameActive
                  ? `${updatedUser.name} can now be recognized for attendance.`
                  : `${updatedUser.name} needs ${REQUIRED_FACE_SAMPLES - updatedUser.samples} more capture(s).`,
                becameActive ? "success" : "info"
              ),
              ...current.notifications
            ]
          };
        });
        if (!capturedUser) {
          throw new Error("Unable to capture face sample");
        }
        return capturedUser;
      },
      markAttendance(input) {
        let result: { record: LiveAttendanceRecord | null; duplicate: boolean; user: LiveUser | null } = {
          record: null,
          duplicate: false,
          user: null
        };

        setState((current) => {
          const user = current.users.find((item) => item.id === input.userId) ?? null;
          result.user = user;
          if (!user) return current;

          const todayRecord = current.attendance.find((record) => record.userId === user.id && record.date === todayKey());
          if (todayRecord) {
            result = { record: todayRecord, duplicate: true, user };
            return {
              ...current,
              activities: [makeActivity(user.name, "Duplicate attendance prevented", `${user.externalId} already marked today`), ...current.activities],
              notifications: [
                makeNotification("Duplicate prevented", `${user.name} already has attendance for today.`, "warning"),
                ...current.notifications
              ]
            };
          }

          const now = new Date();
          const record: LiveAttendanceRecord = {
            id: crypto.randomUUID(),
            userId: user.id,
            name: user.name,
            externalId: user.externalId,
            department: user.department,
            date: formatDate(now),
            time: formatTime(now),
            status: now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 15) ? "Late" : "Present",
            confidence: input.confidence,
            emotion: input.emotion,
            emotionConfidence: input.emotionConfidence,
            source: input.source ?? "face",
            createdAt: now.toISOString()
          };
          result = { record, duplicate: false, user };
          return {
            ...current,
            activeUserId: user.id,
            attendance: [record, ...current.attendance],
            activities: [
              makeActivity(user.name, "Attendance marked", `${record.externalId} at ${record.time} with ${Math.round(record.confidence * 100)}% confidence`),
              ...current.activities
            ],
            notifications: [
              makeNotification("Attendance recorded", `${user.name} was marked ${record.status.toLowerCase()} at ${record.time}.`, "success"),
              ...current.notifications
            ]
          };
        });

        return result;
      },
      markNotificationsRead() {
        setState((current) => ({
          ...current,
          notifications: current.notifications.map((notification) => ({ ...notification, read: true }))
        }));
      },
      resetLiveData() {
        setState(emptyState);
      }
    };
  }, [state, attendanceSyncStatus]);

  return <LiveAttendanceContext.Provider value={value}>{children}</LiveAttendanceContext.Provider>;
}

export function useLiveAttendance() {
  const context = useContext(LiveAttendanceContext);
  if (!context) {
    throw new Error("useLiveAttendance must be used inside LiveAttendanceProvider");
  }
  return context;
}

export function todayKey() {
  return formatDate(new Date());
}

export function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatTime(date: Date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} day ago`;
}

function normalizeState(value: unknown): LiveState {
  if (!value || typeof value !== "object") return emptyState;
  const candidate = value as Partial<LiveState>;
  return {
    activeUserId: typeof candidate.activeUserId === "string" ? candidate.activeUserId : null,
    users: Array.isArray(candidate.users) ? candidate.users : [],
    attendance: Array.isArray(candidate.attendance) ? candidate.attendance : [],
    activities: Array.isArray(candidate.activities) ? candidate.activities : [],
    notifications: Array.isArray(candidate.notifications) ? candidate.notifications : []
  };
}

function makeActivity(name: string, action: string, meta: string): LiveActivity {
  return {
    id: crypto.randomUUID(),
    name,
    action,
    meta,
    createdAt: new Date().toISOString()
  };
}

function makeNotification(title: string, body: string, tone: LiveNotification["tone"]): LiveNotification {
  return {
    id: crypto.randomUUID(),
    title,
    body,
    tone,
    read: false,
    createdAt: new Date().toISOString()
  };
}

