// MODUL 5: helper upload file (foto / dokumen) ke Supabase Storage.
// File lokal (uri dari kamera / document picker) dibaca jadi ArrayBuffer lalu diunggah.
import { supabase } from "./supabase";

export const MEDIA_BUCKET = "laporan-media";
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // batas 5 MB per file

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
