"use client";

/**
 * ZEDU – OfflineIndicator
 * Shows a pill when the browser is offline.
 */

import React, { useEffect, useState } from "react";
import { WifiOff, Wifi } from "lucide-react";

export function OfflineIndicator() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const setOn = () => setOnline(true);
    const setOff = () => setOnline(false);
    window.addEventListener("online", setOn);
    window.addEventListener("offline", setOff);
    return () => {
      window.removeEventListener("online", setOn);
      window.removeEventListener("offline", setOff);
    };
  }, []);

  if (online) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-green-600 bg-green-50 border border-green-200 px-3 py-1.5 rounded-full">
        <Wifi className="w-3.5 h-3.5" />
        Online
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-1.5 rounded-full animate-pulse">
      <WifiOff className="w-3.5 h-3.5" />
      Offline – changes saved locally
    </div>
  );
}
