/**
 * ZEDU – Dexie.js Database (IndexedDB)
 *
 * Defines all client-side tables for offline-first operation:
 *  - outbox  : Unsynchronised mutations (Outbox Pattern)
 *  - sessions: Cached quiz sessions for guest mode
 */

import Dexie, { type Table } from "dexie";
import type { OutboxItem, QuizSession } from "@/types";

export class ZeduDatabase extends Dexie {
  outbox!: Table<OutboxItem, number>;
  quizSessions!: Table<QuizSession, string>;

  constructor() {
    super("ZeduDB");

    this.version(1).stores({
      // outbox: auto-increment PK, indexed by entity and status
      outbox: "++id, tempId, entity, actionType, createdAt, attempts",
      // quizSessions: keyed by session id
      quizSessions: "id, assignmentId, studentId, startedAt, completedAt",
    });
  }
}

// Singleton – safe for both browser and SSR (returns null on server)
let _db: ZeduDatabase | null = null;

export function getDb(): ZeduDatabase {
  if (typeof window === "undefined") {
    throw new Error("ZeduDB is only available in the browser.");
  }
  if (!_db) {
    _db = new ZeduDatabase();
  }
  return _db;
}
