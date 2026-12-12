import type { ActivityKind } from "@prisma/client";

export const heatWeights = {
  VIEW: 1,
  DISCUSSION: 3,
  FOLLOW: 4,
  APPLY: 6,
  JOIN: 8,
} as const satisfies Record<ActivityKind, number>;
export type HeatWindow = "all" | "7d" | "14d" | "1m" | "2m";

export function windowStart(window: HeatWindow, now: Date) {
  if (window === "all") return undefined;
  const start = new Date(now);
  if (window === "7d" || window === "14d") {
    start.setUTCDate(start.getUTCDate() - (window === "7d" ? 7 : 14));
  } else {
    const day = start.getUTCDate();
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - (window === "1m" ? 1 : 2));
    const last = new Date(start);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
    start.setUTCDate(Math.min(day, last.getUTCDate()));
  }
  return start;
}

// Rows may be grouped by competition, user and kind in the database.
export function eventHeat(
  rows: { competitionId: number; userId: number; kind: ActivityKind }[],
) {
  const byEvent = new Map<number, Map<number, number>>();
  for (const row of rows) {
    const accounts =
      byEvent.get(row.competitionId) ?? new Map<number, number>();
    accounts.set(
      row.userId,
      Math.max(accounts.get(row.userId) ?? 0, heatWeights[row.kind]),
    );
    byEvent.set(row.competitionId, accounts);
  }
  return new Map(
    [...byEvent].map(([id, accounts]) => [
      id,
      [...accounts.values()].reduce((sum, points) => sum + points, 0),
    ]),
  );
}
