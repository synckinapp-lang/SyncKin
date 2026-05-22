import { storage } from "@/src/utils/storage";
import { Platform } from "react-native";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";
const TOKEN_KEY = "synckin_token";

async function getToken(): Promise<string | null> {
  return (await storage.secureGet<string>(TOKEN_KEY, "")) || null;
}

export async function setToken(t: string | null) {
  if (t) await storage.secureSet(TOKEN_KEY, t);
  else await storage.secureRemove(TOKEN_KEY);
}

type Options = { method?: string; body?: any; auth?: boolean };

export async function api<T = any>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.auth !== false) {
    const t = await getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method || "GET",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // empty body
  }
  if (!res.ok) {
    const msg = data?.detail || data?.message || `Request failed (${res.status})`;
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return data as T;
}

// Cloudinary direct upload (unsigned preset). Handles web (Blob) and native (RN file URI).
// Returns secure_url or null if not configured.
export async function uploadToCloudinary(uri: string, kind: "image" | "video"): Promise<string | null> {
  const cloud = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const preset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) return null;
  const form = new FormData();
  if (Platform.OS === "web") {
    // On web, fetch the picked URI (data:, blob:, or http URL) as a real Blob —
    // FormData on web can't serialize the RN { uri, name, type } object shape.
    const blobRes = await fetch(uri);
    const blob = await blobRes.blob();
    const filename = kind === "video" ? "upload.mp4" : "upload.jpg";
    form.append("file", blob, filename);
  } else {
    // @ts-ignore — React Native FormData supports { uri, name, type }
    form.append("file", { uri, name: kind === "video" ? "upload.mp4" : "upload.jpg", type: kind === "video" ? "video/mp4" : "image/jpeg" });
  }
  form.append("upload_preset", preset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${kind}/upload`, {
    method: "POST",
    body: form,
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message || "Upload failed");
  return j.secure_url as string;
}

export function isCloudinaryConfigured(): boolean {
  return !!(process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET);
}
