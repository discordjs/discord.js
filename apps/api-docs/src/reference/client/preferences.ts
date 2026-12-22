import { useSyncExternalStore } from "react";
function subscribe(update: () => void) {
  window.addEventListener("grain-preferences", update);
  return () => window.removeEventListener("grain-preferences", update);
}
export function useReexports(initial: boolean) {
  return useSyncExternalStore(
    subscribe,
    () => document.cookie.split(";").some((pair) => pair.trim() === "grain.reexports=1"),
    () => initial,
  );
}
