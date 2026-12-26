// File uploads (Phase 2 Stage C) — Supabase Storage.
//
// Buckets are created by supabase/schema.sql with RLS policies
// (path convention: <bucket>/<user_id>/<file>, first folder is
// the owner):
//   avatars      public  — profile pictures
//   channel-art  public  — listing artwork + analytics screenshots
//   kyc-docs     private — identity documents (owner + admin,
//                          read via short-lived signed URLs only)
//
// Demo fallback: when Supabase env vars are missing every
// helper returns null and the existing placeholder behaviour
// (generated avatar art, "(demo)" notes, URL fields) keeps
// working unchanged. Helpers never throw for validation or
// demo mode; they return { ok: false, error } / null so the
// UI can show a message.
//
// Wired today: the analytics-screenshot input on /sell uploads
// to channel-art when configured. Profile avatar has no upload
// slot in the current UI (generated initial art only), so
// uploadAvatar() is ready for a future slot — see
// DEPLOYMENT.md "File uploads".
import type { SupabaseClient } from "@supabase/supabase-js";
import { getBrowserClient, isSupabaseConfigured } from "./db/client";

export const STORAGE_BUCKETS = {
  avatars: "avatars",
  channelArt: "channel-art",
  kycDocs: "kyc-docs",
} as const;
export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export interface UploadResult {
  ok: boolean;
  /** Storage path inside the bucket, e.g. "<user_id>/1699-ab12.png". */
  path?: string;
  /** Public URL (public buckets only; null for kyc-docs). */
  publicUrl?: string | null;
  error?: string;
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const DOC_TYPES = [...IMAGE_TYPES, "application/pdf"];

export const UPLOAD_LIMITS = {
  avatar: { maxBytes: 2 * 1024 * 1024, types: IMAGE_TYPES, label: "2 MB" },
  channelArt: { maxBytes: 10 * 1024 * 1024, types: ["image/jpeg", "image/png"] as string[], label: "10 MB" },
  kycDoc: { maxBytes: 10 * 1024 * 1024, types: DOC_TYPES, label: "10 MB" },
} as const;

/** Validate a file before upload. Returns an error message or null. */
export function validateUpload(
  file: File,
  kind: keyof typeof UPLOAD_LIMITS
): string | null {
  const limit = UPLOAD_LIMITS[kind];
  if (!file || file.size === 0) return "Please choose a file.";
  if (file.size > limit.maxBytes) return `File is too large (max ${limit.label}).`;
  if (file.type && !limit.types.includes(file.type)) {
    return kind === "kycDoc"
      ? "Only JPG, PNG, WebP, GIF or PDF files are allowed."
      : "Only PNG or JPG images are allowed.";
  }
  return null;
}

function safeExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (fromName && fromName.length <= 5) return fromName;
  const byType: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
    "image/gif": "gif", "application/pdf": "pdf",
  };
  return byType[file.type] || "bin";
}

async function upload(
  bucket: StorageBucket,
  kind: keyof typeof UPLOAD_LIMITS,
  userId: string,
  file: File,
  client?: SupabaseClient | null
): Promise<UploadResult | null> {
  if (!isSupabaseConfigured()) return null; // demo mode: caller keeps placeholder
  const db = client ?? getBrowserClient();
  if (!db) return null;
  const invalid = validateUpload(file, kind);
  if (invalid) return { ok: false, error: invalid };
  if (!userId) return { ok: false, error: "Sign in before uploading." };

  const unique =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  const path = `${userId}/${Date.now()}-${unique}.${safeExtension(file)}`;
  const { error } = await db.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, path, publicUrl: publicUrl(bucket, path, db) };
}

/** Public URL for a public-bucket object; null for kyc-docs / demo. */
export function publicUrl(
  bucket: StorageBucket,
  path: string,
  client?: SupabaseClient | null
): string | null {
  if (bucket === STORAGE_BUCKETS.kycDocs) return null;
  const db = client ?? getBrowserClient();
  if (!db) return null;
  return db.storage.from(bucket).getPublicUrl(path).data.publicUrl || null;
}

/**
 * Upload a profile picture to the public avatars bucket.
 * On success, save result.publicUrl via updateProfile
 * (lib/db/profiles.ts avatarUrl). Null in demo mode.
 */
export function uploadAvatar(userId: string, file: File, client?: SupabaseClient | null) {
  return upload(STORAGE_BUCKETS.avatars, "avatar", userId, file, client);
}

/**
 * Upload listing artwork / an analytics screenshot to the
 * public channel-art bucket. Save result.publicUrl on the
 * listing (artwork_url / screenshot fields). Null in demo.
 */
export function uploadChannelArt(userId: string, file: File, client?: SupabaseClient | null) {
  return upload(STORAGE_BUCKETS.channelArt, "channelArt", userId, file, client);
}

/**
 * Upload an identity document to the PRIVATE kyc-docs bucket.
 * Store result.path on the KYC submission — never a public
 * URL. Admins/owner read it via getKycSignedUrl(). Null in demo.
 */
export function uploadKycDoc(userId: string, file: File, client?: SupabaseClient | null) {
  return upload(STORAGE_BUCKETS.kycDocs, "kycDoc", userId, file, client);
}

/** Short-lived signed URL for a private KYC document (default 10 min). */
export async function getKycSignedUrl(
  path: string,
  expiresInSeconds = 600,
  client?: SupabaseClient | null
): Promise<string | null> {
  const db = client ?? getBrowserClient();
  if (!db) return null;
  const { data, error } = await db.storage
    .from(STORAGE_BUCKETS.kycDocs)
    .createSignedUrl(path, expiresInSeconds);
  if (error) return null;
  return data?.signedUrl ?? null;
}

/** Delete an uploaded object (owner or admin, per bucket policies). */
export async function deleteUpload(
  bucket: StorageBucket,
  path: string,
  client?: SupabaseClient | null
): Promise<boolean> {
  const db = client ?? getBrowserClient();
  if (!db) return false;
  const { error } = await db.storage.from(bucket).remove([path]);
  return !error;
}
