/**
 * ZEDU – Offline Sync Utility (Outbox Pattern)
 *
 * Usage:
 *   import { useOfflineMutation } from "@/lib/sync";
 *
 *   const { mutate } = useOfflineMutation("Attendance", "CREATE");
 *   mutate({ lessonId: "...", studentId: "...", status: "PRESENT" });
 *
 * Architecture:
 *  1. Every mutation first writes to the local IndexedDB "outbox" table.
 *  2. A Service Worker listens for the "online" event and postMessages back.
 *  3. flushOutbox() batch-uploads all pending items to POST /api/sync.
 *  4. Successfully synced rows are removed from the outbox.
 */

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OutboxItem, SyncActionType } from "@/types";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum number of sync attempts before an outbox item is considered dead. */
const MAX_SYNC_ATTEMPTS = 5;

/** Number of outbox items to upload in a single API request.
 *  Kept small to stay within typical Zambian low-bandwidth constraints. */
const SYNC_BATCH_SIZE = 20;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async function getDb() {
  const { getDb: _getDb } = await import("@/lib/db");
  return _getDb();
}

/** Write a mutation to the local outbox and return the temp ID. */
async function enqueueOutbox(
  entity: string,
  actionType: SyncActionType,
  payload: Record<string, unknown>,
  entityId?: string
): Promise<string> {
  const db = await getDb();
  const tempId = crypto.randomUUID();
  const item: OutboxItem = {
    tempId,
    entity,
    entityId,
    actionType,
    payload,
    createdAt: Date.now(),
    attempts: 0,
  };
  await db.outbox.add(item);
  return tempId;
}

/** Upload a batch of outbox items to the server. */
async function uploadBatch(items: OutboxItem[]): Promise<void> {
  const response = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actions: items }),
  });

  if (!response.ok) {
    throw new Error(`Sync failed: ${response.status} ${response.statusText}`);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Flush all pending outbox items to the server.
 * Called automatically when the service worker detects connectivity.
 * Can also be called manually (e.g. pull-to-refresh).
 */
export async function flushOutbox(): Promise<{
  synced: number;
  failed: number;
}> {
  const db = await getDb();
  const pending = await db.outbox.where("attempts").below(MAX_SYNC_ATTEMPTS).toArray();

  if (pending.length === 0) return { synced: 0, failed: 0 };

  let synced = 0;
  let failed = 0;

  // Process in batches to limit payload size on low-bandwidth connections
  for (let i = 0; i < pending.length; i += SYNC_BATCH_SIZE) {
    const batch = pending.slice(i, i + SYNC_BATCH_SIZE);
    try {
      await uploadBatch(batch);
      // Remove successfully synced items
      const ids = batch
        .map((item) => item.id)
        .filter((id): id is number => id !== undefined);
      await db.outbox.bulkDelete(ids);
      synced += batch.length;
    } catch (err) {
      // Increment attempt counter for each item in the failed batch
      for (const item of batch) {
        if (item.id !== undefined) {
          await db.outbox.update(item.id, {
            attempts: item.attempts + 1,
            lastError: err instanceof Error ? err.message : String(err),
          });
        }
      }
      failed += batch.length;
    }
  }

  return { synced, failed };
}

/**
 * React Query mutation hook that writes to the local outbox and, if online,
 * immediately attempts to flush to the server.
 *
 * @param entity  - Prisma model name, e.g. "Attendance"
 * @param actionType - "CREATE" | "UPDATE" | "DELETE"
 */
export function useOfflineMutation<TPayload extends Record<string, unknown>>(
  entity: string,
  actionType: SyncActionType
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      payload,
      entityId,
    }: {
      payload: TPayload;
      entityId?: string;
    }) => {
      await enqueueOutbox(entity, actionType, payload, entityId);

      // If online, try to flush immediately (optimistic sync)
      if (navigator.onLine) {
        await flushOutbox();
      }
    },
    onSuccess: () => {
      // Invalidate relevant caches so UI reflects the change
      queryClient.invalidateQueries({ queryKey: [entity.toLowerCase()] });
    },
  });
}

// ---------------------------------------------------------------------------
// Service Worker message bridge
// ---------------------------------------------------------------------------

/**
 * Register a listener so that when the Service Worker posts a "SYNC" message
 * (triggered by the Background Sync API), we flush the outbox.
 *
 * Call this once in your root layout / _app.
 */
export function registerSyncListener(): () => void {
  if (typeof window === "undefined") return () => {};

  const handler = (event: MessageEvent) => {
    if (event.data?.type === "BACKGROUND_SYNC") {
      flushOutbox().catch(console.error);
    }
  };

  navigator.serviceWorker?.addEventListener("message", handler);

  // Also flush when browser transitions from offline → online
  const onlineHandler = () => flushOutbox().catch(console.error);
  window.addEventListener("online", onlineHandler);

  return () => {
    navigator.serviceWorker?.removeEventListener("message", handler);
    window.removeEventListener("online", onlineHandler);
  };
}
