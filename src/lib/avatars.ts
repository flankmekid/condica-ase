import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";

export const AVATAR_BUCKET = "avatars";
export const AVATAR_SIZE = 256;
export const AVATAR_MAX_BYTES = 524288;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The selected image could not be read."));
    };
    image.src = url;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function prepareAvatarBlob(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg"; mime: string }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Profile pictures must be image files.");
  }
  const image = await loadImage(file);
  const minEdge = Math.min(image.naturalWidth, image.naturalHeight);
  if (minEdge === 0) {
    throw new Error("The selected image has no dimensions.");
  }
  const sx = Math.floor((image.naturalWidth - minEdge) / 2);
  const sy = Math.floor((image.naturalHeight - minEdge) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("This browser cannot process the image.");
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sx, sy, minEdge, minEdge, 0, 0, AVATAR_SIZE, AVATAR_SIZE);

  let blob = await encodeCanvas(canvas, "image/webp", 0.84);
  let ext: "webp" | "jpg" = "webp";
  let mime = "image/webp";

  if (!blob || blob.type !== "image/webp") {
    blob = await encodeCanvas(canvas, "image/jpeg", 0.85);
    ext = "jpg";
    mime = "image/jpeg";
  }

  if (!blob) {
    throw new Error("Could not encode profile picture.");
  }
  if (blob.size > AVATAR_MAX_BYTES) {
    throw new Error("The compressed image is larger than 512 KB. Try a smaller photo.");
  }
  return { blob, ext, mime };
}

export async function uploadProfileAvatar(
  supabase: SupabaseClient<Database>,
  userId: string,
  file: File,
  previousPath?: string | null
): Promise<string> {
  const { blob, ext, mime } = await prepareAvatarBlob(file);
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, blob, {
    contentType: mime,
    upsert: true,
    cacheControl: "31536000"
  });
  if (error) {
    throw new Error(error.message);
  }
  if (previousPath && previousPath !== path) {
    await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
  }
  return path;
}

export async function removeProfileAvatar(
  supabase: SupabaseClient<Database>,
  path: string
): Promise<void> {
  await supabase.storage.from(AVATAR_BUCKET).remove([path]);
}

export function getAvatarPublicUrl(path: string | null | undefined): string | null {
  if (!path) {
    return null;
  }
  const baseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  if (!baseUrl) {
    return null;
  }
  return `${baseUrl}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}

export function initialsForName(name: string | null | undefined): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
