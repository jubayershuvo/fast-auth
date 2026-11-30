import { NextResponse } from "next/server";

import { apiSuccess, handleApiError } from "@/lib/api-response";
import { requireApplicationAccess } from "@/lib/access";
import { getApplicationStats } from "@/lib/stats";

/**
 * GET /api/dashboard/applications/:appId/stats
 *
 * Counts backing the overview cards: users, devices, sessions, and the recent
 * success/failure split for the last 7 days.
 *
 * For a reseller the figures cover ONLY the end users they created, and the
 * application-wide traffic numbers are reported as 0.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/dashboard/applications/[appId]/stats">,
): Promise<NextResponse> {
  try {
    const { appId } = await ctx.params;
    const { scope } = await requireApplicationAccess(appId);
    const stats = await getApplicationStats(appId, scope);
    // Same keys the endpoint has always returned.
    return apiSuccess({
      total: stats.totalUsers,
      banned: stats.bannedUsers,
      expired: stats.expiredUsers,
      active: stats.activeUsers,
      devices: stats.totalDevices,
      activeSessions: stats.activeSessions,
      loginsLast7Days: stats.loginsLast7Days,
      failuresLast7Days: stats.failuresLast7Days,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
