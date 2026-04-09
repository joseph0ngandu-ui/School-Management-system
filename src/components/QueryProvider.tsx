"use client";

/**
 * ZEDU – React Query Provider
 * Wraps the app with QueryClientProvider and registers the sync listener.
 */

import React, { useEffect, useRef } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { registerSyncListener } from "@/lib/sync";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
    mutations: { retry: 0 },
  },
});

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const unregisterRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    unregisterRef.current = registerSyncListener();
    return () => unregisterRef.current?.();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
