import { createFileRoute } from "@tanstack/react-router";
import { Browse } from "../explore";
export const Route = createFileRoute("/bookmarks")({ component: Browse });
