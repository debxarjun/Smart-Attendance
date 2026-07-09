"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export const REQUIRED_FACE_SAMPLES = 3;

export type LiveUser = {
  id: string;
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
  readyUsers: LiveUser[];
  todayRecords: LiveAttendanceRecord[];
  registerOrUpdateUser: (input: RegisterInput) => LiveUser;
  captureFaceSample: (input: RegisterInput) => LiveUser;
  markAttendance: (input: MarkAttendanceInput) => { record: LiveAttendanceRecord | null; duplicate: boolean; user: LiveUser | null };
  markNotificationsRead: () => void;
  resetLiveData: () => void;
};

const storageKey = "attendly-live-state-v1";

const emptyState: LiveState = {
  users: [],
  attendance: [],
  activities: [],
  notifications: []
};

const LiveAttendanceContext = createContext<LiveAttendanceContextValue | null>(null);

export function LiveAttendanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LiveState>(emptyState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      try {
        setState(JSON.parse(stored) as LiveState);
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

  const value = useMemo<LiveAttendanceContextValue>(() => {
    const today = todayKey();
    const readyUsers = state.users.filter((user) => user.samples >= REQUIRED_FACE_SAMPLES && user.status === "Active");
    const todayRecords = state.attendance.filter((record) => record.date === today);

    return {
      ...state,
      readyUsers,
      todayRecords,
      registerOrUpdateUser(input) {
        let resultUser: LiveUser | null = null;
        setState((current) => {
          const now = new Date().toISOString();
          const existing = current.users.find((user) => user.externalId.toLowerCase() === input.externalId.trim().toLowerCase());
          if (existing) {
            resultUser = {
              ...existing,
              name: input.name.trim(),
              email: input.email.trim(),
              department: input.department.trim(),
              title: input.title?.trim(),
              phone: input.phone?.trim(),
              updatedAt: now
            };
            return {
              ...current,
              users: current.users.map((user) => (user.id === existing.id ? resultUser as LiveUser : user))
            };
          }

          resultUser = {
            id: crypto.randomUUID(),
            name: input.name.trim(),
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

          return {
            ...current,
            users: [resultUser as LiveUser, ...current.users],
            activities: [
              makeActivity(resultUser.name, "User profile created", `${resultUser.externalId} in ${resultUser.department}`),
              ...current.activities
            ],
            notifications: [
              makeNotification("New user registered", `${resultUser.name} is ready for face sample capture.`, "info"),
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
          capturedUser = {
            ...baseUser,
            name: input.name.trim(),
            email: input.email.trim(),
            department: input.department.trim(),
            title: input.title?.trim() || baseUser.title,
            phone: input.phone?.trim() || baseUser.phone,
            samples: nextSamples,
            status: becameActive || nextSamples >= REQUIRED_FACE_SAMPLES ? "Active" : "Enrolling",
            updatedAt: now
          };

          const users = existing
            ? current.users.map((user) => (user.id === baseUser.id ? capturedUser as LiveUser : user))
            : [capturedUser as LiveUser, ...current.users];

          return {
            ...current,
            users,
            activities: [
              makeActivity(
                capturedUser.name,
                becameActive ? "Face profile activated" : "Face sample captured",
                `${capturedUser.samples}/${REQUIRED_FACE_SAMPLES} samples`
              ),
              ...current.activities
            ],
            notifications: [
              makeNotification(
                becameActive ? "Face profile ready" : "Face sample captured",
                becameActive
                  ? `${capturedUser.name} can now be recognized for attendance.`
                  : `${capturedUser.name} needs ${REQUIRED_FACE_SAMPLES - capturedUser.samples} more capture(s).`,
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
  }, [state]);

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
  return date.toISOString().slice(0, 10);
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
