"use client";

/**
 * ZEDU – GradeEntryForm
 *
 * An offline-capable grade entry form.
 * - Stores grades locally using the Outbox Pattern if offline.
 * - Syncs automatically when connectivity is restored.
 */

import React, { useState } from "react";
import { CheckCircle, RefreshCw } from "lucide-react";
import { useOfflineMutation } from "@/lib/sync";
import type { GradeEntry } from "@/types";

interface GradeEntryFormProps {
  initialEntries: GradeEntry[];
}

interface LocalGradeEntry extends GradeEntry {
  localScore: string;
  localFeedback: string;
  saved: boolean;
}

export function GradeEntryForm({ initialEntries }: GradeEntryFormProps) {
  const [entries, setEntries] = useState<LocalGradeEntry[]>(
    initialEntries.map((e) => ({
      ...e,
      localScore: e.score?.toString() ?? "",
      localFeedback: e.feedback ?? "",
      saved: false,
    }))
  );

  const { mutate: saveGrade, isPending } = useOfflineMutation<{
    assignmentId: string;
    studentId: string;
    score: number;
    feedback: string;
    status: string;
  }>("Submission", "UPDATE");

  const handleSave = (entry: LocalGradeEntry) => {
    const score = parseFloat(entry.localScore);
    if (isNaN(score)) return;

    saveGrade(
      {
        payload: {
          assignmentId: entry.assignmentId,
          studentId: entry.studentId,
          score,
          feedback: entry.localFeedback,
          status: "GRADED",
        },
        entityId: `${entry.assignmentId}_${entry.studentId}`,
      },
      {
        onSuccess: () => {
          setEntries((prev) =>
            prev.map((e) =>
              e.studentId === entry.studentId &&
              e.assignmentId === entry.assignmentId
                ? { ...e, saved: true }
                : e
            )
          );
        },
      }
    );
  };

  if (entries.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-4 text-center">
        No pending submissions to grade.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {entries.map((entry) => (
        <div
          key={`${entry.assignmentId}-${entry.studentId}`}
          className="flex flex-col sm:flex-row gap-3 p-4 border border-gray-200 rounded-xl"
        >
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900">
              {entry.studentName}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              Assignment: {entry.assignmentId}
            </p>
          </div>

          <div className="flex gap-3 items-start">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Score</label>
              <input
                type="number"
                min={0}
                max={100}
                value={entry.localScore}
                onChange={(e) =>
                  setEntries((prev) =>
                    prev.map((en) =>
                      en.studentId === entry.studentId &&
                      en.assignmentId === entry.assignmentId
                        ? { ...en, localScore: e.target.value, saved: false }
                        : en
                    )
                  )
                }
                placeholder="0–100"
                className="w-20 border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="flex-1">
              <label className="text-xs text-gray-500 block mb-1">
                Feedback
              </label>
              <input
                type="text"
                value={entry.localFeedback}
                onChange={(e) =>
                  setEntries((prev) =>
                    prev.map((en) =>
                      en.studentId === entry.studentId &&
                      en.assignmentId === entry.assignmentId
                        ? {
                            ...en,
                            localFeedback: e.target.value,
                            saved: false,
                          }
                        : en
                    )
                  )
                }
                placeholder="Optional feedback…"
                className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="pt-5">
              {entry.saved ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <button
                  onClick={() => handleSave(entry)}
                  disabled={isPending || !entry.localScore}
                  className="flex items-center gap-1.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
                >
                  {isPending ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : null}
                  Save
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
