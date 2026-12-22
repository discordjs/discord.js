import type { EntryPoint, PackageId, PackageMeta } from "@graindoc/model";
import type { Details, Release } from "../../lib/types.ts";

export type Job = { key: string; id: PackageId; point?: EntryPoint };
export type Result = {
  details: Details;
  graph: Release["graph"];
  meta?: PackageMeta;
  chunks?: string[];
  message?: string;
};
export type Reply = { key: string; value?: Result; reset?: boolean; error?: string };
