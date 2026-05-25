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
// Returns secure_url, or throws with a clear message.
// Adds a single automatic retry on network/5xx failure.
export async function uploadToCloudinary(
  uri: string,
  kind: "image" | "video",
  onProgress?: (pct: number) => void,
): Promise<string | null> {
  const cloud = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const preset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
  if (!cloud || !preset) return null;
  const url = `https://api.cloudinary.com/v1_1/${cloud}/${kind}/upload`;

  const buildForm = async (): Promise<FormData> => {
    const form = new FormData();
    if (Platform.OS === "web") {
      const blobRes = await fetch(uri);
      if (!blobRes.ok) throw new Error("Could not read the selected file.");
      const blob = await blobRes.blob();
      const filename = kind === "video" ? "upload.mp4" : "upload.jpg";
      form.append("file", blob, filename);
    } else {
      // @ts-ignore — React Native FormData supports { uri, name, type }
      form.append("file", {
        uri,
        name: kind === "video" ? "upload.mp4" : "upload.jpg",
        type: kind === "video" ? "video/mp4" : "image/jpeg",
      });
    }
    form.append("upload_preset", preset);
    return form;
  };

  const attempt = async (): Promise<string> => {
    const form = await buildForm();
    // Use XHR on web for progress reporting; fallback to fetch otherwise.
    if (Platform.OS === "web" && typeof XMLHttpRequest !== "undefined") {
      return await new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => {
          try {
            const j = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300 && j.secure_url) {
              resolve(j.secure_url as string);
            } else {
              reject(new Error(j?.error?.message || `Upload failed (${xhr.status})`));
            }
          } catch (err: any) {
            reject(new Error(err?.message || "Upload failed"));
          }
        };
        xhr.onerror = () => reject(new Error("Network error while uploading. Check your connection."));
        xhr.ontimeout = () => reject(new Error("Upload timed out. Try again with a smaller file."));
        xhr.timeout = kind === "video" ? 120_000 : 60_000;
        xhr.send(form);
      });
    }
    const res = await fetch(url, { method: "POST", body: form });
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok || !j.secure_url) {
      throw new Error(j?.error?.message || `Upload failed (${res.status})`);
    }
    return j.secure_url as string;
  };

  try {
    return await attempt();
  } catch (e: any) {
    // Retry once on transient failure
    const msg = (e?.message || "").toLowerCase();
    if (msg.includes("network") || msg.includes("timed out") || msg.includes("failed (5")) {
      try {
        return await attempt();
      } catch (e2: any) {
        throw new Error(e2?.message || "Upload failed after retry");
      }
    }
    throw e;
  }
}

export function isCloudinaryConfigured(): boolean {
  return !!(process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET);
}
