// helper
import { supabase } from "./supabase";

export const MEDIA_BUCKET = "laporan-media";
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // batas 5 MB per file

export function isImageFile(
  nameOrUrl?: string | null,
  mimeType?: string | null,
): boolean {
  if (mimeType?.toLowerCase().startsWith("image/")) return true;
  if (!nameOrUrl) return false;
  const clean = nameOrUrl.split("?")[0].split("#")[0];
  return /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(clean);
}

export function inferImageMimeType(
  name?: string | null,
  mimeType?: string | null,
): string {
  if (mimeType?.toLowerCase().startsWith("image/")) return mimeType;
  const ext = (name ?? "").split("?")[0].split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "heic" || ext === "heif") return "image/heic";
  if (ext === "bmp") return "image/bmp";
  return "image/jpeg";
}

export async function uploadMedia(
  uri: string,
  userId: string,
  fileName: string,
  contentType: string,
): Promise<string> {
  // 1. Baca file lokal
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();

  // 2. Path = <user_id>/<timestamp>-<nama aman>  (folder pertama harus user_id, dicek RLS storage)
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${userId}/${Date.now()}-${safeName}`;

  // 3. Upload
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, buffer, { contentType, upsert: false });
  if (error) throw new Error(`Gagal mengunggah file: ${error.message}`);

  // 4. Kembalikan URL publik
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}