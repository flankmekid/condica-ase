export type OverrideScope = "group" | "personal";
export type ExceptionMode = "room_change" | "moved" | "cancelled";

export function scopeOwnerId(scope: OverrideScope, userId: string): string | null {
  return scope === "personal" ? userId : null;
}
