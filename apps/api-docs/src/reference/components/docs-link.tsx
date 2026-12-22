"use client";
import { createContext, useContext, type ComponentProps } from "react";
import { Link } from "react-router";

export const PendingTarget = createContext<string | undefined>(undefined);
const Target = createContext<string | undefined>(undefined);

export function DocsLink({href,...props}: ComponentProps<"a">) {
  if ( !href?.startsWith("/") || href.startsWith("//")) return <a href={href} {...props} />;
  return <Target.Provider value={href}><Link to={href} discover="none" {...props}/></Target.Provider>;
}

export function usePendingLink() {
  const href = useContext(Target);
  return useContext(PendingTarget) === href && !!href;
}
