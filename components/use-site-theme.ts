"use client";
import { useSyncExternalStore } from "react";
import { applySiteTheme } from "../lib/site-theme.mjs";

function subscribe(callback: () => void) {
  window.addEventListener("simplecuan:theme-change", callback);
  return () => window.removeEventListener("simplecuan:theme-change", callback);
}
function snapshot() {
  return document.documentElement.dataset.scTheme === "dark" ? "dark" : "light";
}
function serverSnapshot() { return "light"; }

export function useSiteTheme() {
  return [useSyncExternalStore(subscribe, snapshot, serverSnapshot), applySiteTheme] as const;
}
