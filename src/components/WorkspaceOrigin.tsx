"use client";

import { useEffect } from "react";

export function WorkspaceOrigin() {
  useEffect(() => {
    void fetch("/api/workspace/origin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin: window.location.origin }),
    });
  }, []);
  return null;
}
