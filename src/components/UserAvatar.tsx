"use client";

import Image from "next/image";
import { cn } from "@/components/ui";
import { getAvatarPublicUrl, initialsForName } from "@/lib/avatars";

export function UserAvatar({
  name,
  avatarPath,
  size = 36,
  className
}: {
  name?: string | null;
  avatarPath?: string | null;
  size?: number;
  className?: string;
}) {
  const url = getAvatarPublicUrl(avatarPath);
  const initials = initialsForName(name);

  if (url) {
    return (
      <span
        className={cn(
          "relative inline-flex shrink-0 overflow-hidden rounded-full border border-border bg-surface-hover",
          className
        )}
        style={{ width: size, height: size }}
      >
        <Image
          src={url}
          alt={name ? `${name} avatar` : "Profile picture"}
          width={size}
          height={size}
          unoptimized
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-surface-hover font-mono font-semibold text-accent-ink select-none",
        size >= 48 ? "text-base" : size >= 32 ? "text-xs" : "text-[10px]",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
