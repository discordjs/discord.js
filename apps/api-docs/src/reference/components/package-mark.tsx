import { createContext, useContext } from "react";
import { Box, CalendarDays } from "lucide-react";

const colors: Record<string, string> = {
  react: "#1eb8e7",
  typescript: "#377dce",
  zod: "#3466bd",
  next: "#545767",
  vite: "#9365f5",
  tailwindcss: "#06b6d4",
  vue: "#31b681",
  axios: "#7754eb",
  lodash: "#3889cb",
  express: "#777887",
  prettier: "#df974f",
  svelte: "#f45d34",
  "lucide-react": "#ed6262",
  eslint: "#714be3",
  rxjs: "#d0449d",
  "discord.js": "#5865f2",
  "@tanstack/react-query": "#f27845",
};
export function brand(name: string) {
  return Object.hasOwn(colors, name) ? colors[name] : "#0ea5e9";
}

// Host applications may already identify their own package in the header.
export const UnbrandedPackage = createContext<string | undefined>(undefined);

export function PackageMark({ name, ecosystem }: { name: string; ecosystem?: string }) {
  if (useContext(UnbrandedPackage) === name) return null;
  if (ecosystem && ecosystem !== "npm")
    return <Box className="package-mark generic-mark" aria-hidden="true" />;
  if (name === "date-fns")
    return <CalendarDays className="package-mark" color="#a74387" aria-hidden="true" />;
  if (!Object.hasOwn(colors, name)) return <Box className="package-mark generic-mark" aria-hidden="true" />;
  return (
    <img
      src={"/marks/" + (name === "@tanstack/react-query" ? "react-query" : name) + ".svg"}
      alt=""
      width="36"
      height="36"
      className="package-mark"
      data-brand={name}
    />
  );
}
