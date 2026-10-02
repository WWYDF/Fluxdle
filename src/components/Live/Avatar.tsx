"use client";

import { useState } from "react";
import { UserIcon } from "@phosphor-icons/react";

type AvatarProps = {
  src: string | null;
  size?: number;
};

export function Avatar({ src, size = 28 }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-full bg-key text-key-foreground"
        style={{ width: size, height: size }}
      >
        <UserIcon size={size * 0.6} weight="bold" />
      </span>
    );
  }

  return (
    // Plain <img>: avatars come from an external CDN not configured for next/image.
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
}
