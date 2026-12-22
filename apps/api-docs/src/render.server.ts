import type { ReleaseManifest } from "./latest";
import { AsyncLocalStorage } from "node:async_hooks";

// A streamed response starts before the package lookup finishes. Only allow
// the background cache writer to persist a completed, validated selection.
export type RenderState = {
  source?: string;
  durable?: Promise<boolean>;
  manifest?: ReleaseManifest;
  refreshing?: boolean;
};
export const renderState = new AsyncLocalStorage<RenderState>();
