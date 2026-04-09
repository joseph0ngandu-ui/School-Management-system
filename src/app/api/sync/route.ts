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
import type { OutboxItem } from "@/types";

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

// In production this would use the Prisma client.
// The handler is intentionally database-agnostic so it can be unit-tested
// without a live DB connection.
async function persistAction(action: OutboxItem): Promise<void> {
  // Dynamically import Prisma so Next.js can tree-shake it in environments
  // where it is not installed (e.g. edge previews).
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();

  try {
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
  } finally {
    await prisma.$disconnect();
  }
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
