import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";

export const PROOF_BUCKET = "attendance-proofs";
export const PROOF_MAX_EDGE = 1280;
export const PROOF_QUALITY = 0.78;
export const PROOF_MAX_BYTES = 1048576;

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

function encodeCanvas(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("The image could not be encoded."));
          return;
        }
        resolve(blob);
      },
      "image/webp",
      PROOF_QUALITY
    );
  });
}

export async function resizeProofToWebp(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Attendance proofs must be image files.");
  }
  const image = await loadImage(file);
  const longestEdge = Math.max(image.naturalWidth, image.naturalHeight);
  if (longestEdge === 0) {
    throw new Error("The selected image has no dimensions.");
  }
  const scale = Math.min(1, PROOF_MAX_EDGE / longestEdge);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("This browser cannot prepare the image.");
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  const blob = await encodeCanvas(canvas);
  if (blob.type !== "image/webp") {
    throw new Error("This browser cannot encode WebP proof images. Try another browser or a smaller image.");
  }
  if (blob.size > PROOF_MAX_BYTES) {
    throw new Error("The compressed proof is larger than 1 MB. Try a smaller image.");
  }
  return blob;
}

export function proofPathFor(userId: string, logId: string): string {
  return `${userId}/${logId}.webp`;
}

export async function uploadAttendanceProof(
  supabase: SupabaseClient<Database>,
  userId: string,
  logId: string,
  file: File | Blob
): Promise<string> {
  const blob = file instanceof File ? await resizeProofToWebp(file) : file;
  const path = proofPathFor(userId, logId);
  const { error } = await supabase.storage.from(PROOF_BUCKET).upload(path, blob, {
    contentType: "image/webp",
    upsert: true,
    cacheControl: "3600"
  });
  if (error) {
    throw new Error(error.message);
  }
  return path;
}

export async function removeAttendanceProof(
  supabase: SupabaseClient<Database>,
  path: string
): Promise<void> {
  const { error } = await supabase.storage.from(PROOF_BUCKET).remove([path]);
  if (error) {
    throw new Error(error.message);
  }
}

export async function createProofSignedUrl(
  supabase: SupabaseClient<Database>,
  path: string,
  expiresInSeconds = 60
): Promise<string> {
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? "The proof preview could not be created.");
  }
  return data.signedUrl;
}
