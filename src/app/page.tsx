import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-primary-50 to-blue-100 flex items-center justify-center">
      <div className="text-center space-y-6 p-8">
        <h1 className="text-5xl font-bold text-primary-900">ZEDU</h1>
        <p className="text-xl text-gray-600 max-w-lg mx-auto">
          Offline-first School Management System for Zambian high schools.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            href="/admin/dashboard"
            className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-xl font-medium transition-colors"
          >
            Admin Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
