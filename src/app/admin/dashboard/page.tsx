/**
 * ZEDU – Admin Dashboard (Next.js 15 Server Component)
 *
 * Features:
 *  - Summary table of student fees paid vs. outstanding (ZMW – Zambian Kwacha)
 *  - Grade entry form that works offline and syncs when back online
 *  - Currency formatted with `en-ZM` locale
 */

import React, { Suspense } from "react";
import type { StudentFeesSummary, GradeEntry } from "@/types";
import { GradeEntryForm } from "@/components/admin/GradeEntryForm";
import { OfflineIndicator } from "@/components/OfflineIndicator";

// ---------------------------------------------------------------------------
// Currency formatter – ZMW / Zambian Kwacha
// ---------------------------------------------------------------------------

function formatZMW(amount: number): string {
  return new Intl.NumberFormat("en-ZM", {
    style: "currency",
    currency: "ZMW",
    minimumFractionDigits: 2,
  }).format(amount);
}

// ---------------------------------------------------------------------------
// Data fetching (server-side)
// In production these would query the Prisma/NestJS backend.
// ---------------------------------------------------------------------------

async function getStudentFeesSummary(): Promise<StudentFeesSummary[]> {
  // TODO: replace with actual API/Prisma call
  return [
    {
      studentId: "s1",
      studentName: "Chanda Mwale",
      grade: "Grade 10A",
      totalFees: 4500,
      totalPaid: 4500,
      outstanding: 0,
      lastPaymentDate: new Date("2025-01-15"),
      lastPaymentStatus: "VERIFIED",
    },
    {
      studentId: "s2",
      studentName: "Mutale Banda",
      grade: "Grade 10A",
      totalFees: 4500,
      totalPaid: 2250,
      outstanding: 2250,
      lastPaymentDate: new Date("2025-01-10"),
      lastPaymentStatus: "VERIFIED",
    },
    {
      studentId: "s3",
      studentName: "Lombe Phiri",
      grade: "Grade 11B",
      totalFees: 4500,
      totalPaid: 0,
      outstanding: 4500,
      lastPaymentStatus: "PENDING",
    },
    {
      studentId: "s4",
      studentName: "Kapambwe Zulu",
      grade: "Grade 11B",
      totalFees: 4500,
      totalPaid: 4500,
      outstanding: 0,
      lastPaymentDate: new Date("2025-01-20"),
      lastPaymentStatus: "VERIFIED",
    },
  ];
}

async function getPendingGrades(): Promise<GradeEntry[]> {
  // TODO: replace with actual API/Prisma call
  return [
    {
      studentId: "s1",
      studentName: "Chanda Mwale",
      assignmentId: "a1",
      status: "SUBMITTED",
    },
    {
      studentId: "s2",
      studentName: "Mutale Banda",
      assignmentId: "a1",
      status: "SUBMITTED",
    },
  ];
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string; label: string }> = {
    VERIFIED: { bg: "bg-green-100", text: "text-green-700", label: "Verified" },
    PENDING: { bg: "bg-yellow-100", text: "text-yellow-700", label: "Pending" },
    REJECTED: { bg: "bg-red-100", text: "text-red-700", label: "Rejected" },
  };
  const style = map[status] ?? {
    bg: "bg-gray-100",
    text: "text-gray-600",
    label: status,
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}
    >
      {style.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Fees Summary Table (Server Component)
// ---------------------------------------------------------------------------

async function FeesSummaryTable() {
  const records = await getStudentFeesSummary();

  const totalDue = records.reduce((s, r) => s + r.totalFees, 0);
  const totalPaid = records.reduce((s, r) => s + r.totalPaid, 0);
  const totalOutstanding = records.reduce((s, r) => s + r.outstanding, 0);

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-gray-100">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="text-lg font-semibold text-gray-900">
          Student Fees — Term 1 2025
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          All amounts in Zambian Kwacha (ZMW)
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 divide-x border-b border-gray-100">
        {[
          { label: "Total Billed", value: formatZMW(totalDue), color: "text-gray-900" },
          { label: "Total Paid", value: formatZMW(totalPaid), color: "text-green-600" },
          { label: "Outstanding", value: formatZMW(totalOutstanding), color: "text-red-600" },
        ].map((stat) => (
          <div key={stat.label} className="px-6 py-4">
            <p className="text-xs text-gray-500 uppercase tracking-wider">
              {stat.label}
            </p>
            <p className={`text-2xl font-bold mt-1 ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100">
          <thead className="bg-gray-50">
            <tr>
              {["Student", "Grade", "Total Fees", "Paid", "Outstanding", "Status"].map((h) => (
                <th
                  key={h}
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-50">
            {records.map((r) => (
              <tr key={r.studentId} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4 text-sm font-medium text-gray-900">
                  {r.studentName}
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">{r.grade}</td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {formatZMW(r.totalFees)}
                </td>
                <td className="px-6 py-4 text-sm text-green-600 font-medium">
                  {formatZMW(r.totalPaid)}
                </td>
                <td
                  className={`px-6 py-4 text-sm font-medium ${
                    r.outstanding > 0 ? "text-red-600" : "text-gray-400"
                  }`}
                >
                  {formatZMW(r.outstanding)}
                </td>
                <td className="px-6 py-4">
                  <StatusBadge status={r.lastPaymentStatus} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function AdminDashboardPage() {
  const pendingGrades = await getPendingGrades();

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-primary-900">ZEDU Admin</h1>
            <p className="text-sm text-gray-500 mt-0.5">School Management Dashboard</p>
          </div>
          {/* Offline indicator is a Client Component */}
          <OfflineIndicator />
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Fees summary */}
        <Suspense
          fallback={
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-64 animate-pulse" />
          }
        >
          <FeesSummaryTable />
        </Suspense>

        {/* Grade entry */}
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-lg font-semibold text-gray-900">
              Grade Entry — Pending Submissions
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Grades saved offline will sync automatically when connected.
            </p>
          </div>
          <div className="px-6 py-5">
            <GradeEntryForm initialEntries={pendingGrades} />
          </div>
        </section>
      </div>
    </main>
  );
}
