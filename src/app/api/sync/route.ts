/**
 * ZEDU – /api/sync  (POST)
 *
 * Accepts a batch of OutboxItem actions from the client and persists them
 * to the database. This is the server-side counterpart of the Outbox Pattern.
 *
 * Request body: { actions: OutboxItem[] }
 * Response:     { synced: number; failed: SyncError[] }
 */

import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import type { OutboxItem } from "@/types";

// ---------------------------------------------------------------------------
// Singleton Prisma client
// Reused across requests in the same server process to avoid connection pool
// exhaustion when many outbox items arrive at once.
// ---------------------------------------------------------------------------

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["error"] : [] });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

interface SyncError {
  tempId: string;
  error: string;
}

interface SyncRequestBody {
  actions: OutboxItem[];
}

interface SyncResult {
  synced: number;
  failed: SyncError[];
}

async function persistAction(action: OutboxItem): Promise<void> {
  await prisma.syncAction.create({
    data: {
      entity: action.entity,
      entityId: action.entityId ?? null,
      actionType: action.actionType,
      payload: action.payload as import("@prisma/client").Prisma.InputJsonValue,
      status: "SYNCED",
      syncedAt: new Date(),
    },
  });
}

export async function POST(req: NextRequest): Promise<NextResponse<SyncResult>> {
  let body: SyncRequestBody;

  try {
    body = (await req.json()) as SyncRequestBody;
  } catch {
    return NextResponse.json(
      { synced: 0, failed: [{ tempId: "unknown", error: "Invalid JSON body" }] },
      { status: 400 }
    );
  }

  const { actions } = body;

  if (!Array.isArray(actions) || actions.length === 0) {
    return NextResponse.json({ synced: 0, failed: [] });
  }

  const failed: SyncError[] = [];
  let synced = 0;

  for (const action of actions) {
    try {
      await persistAction(action);
      synced++;
    } catch (err) {
      failed.push({
        tempId: action.tempId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return NextResponse.json({ synced, failed });
}
