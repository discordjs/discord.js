import { createFileRoute } from "@tanstack/react-router";
import { ResolveRelease } from "../resolve";
export const Route = createFileRoute("/open")({ component: ResolveRelease });
