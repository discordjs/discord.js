"use client";
import { Kbd } from "../../ui/components/kbd";
import { useEffect, useState } from "react";

export function SearchShortcut() {
  const [modifier, setModifier] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘");
  }, []);
  return <Kbd aria-hidden="true">{modifier} K</Kbd>;
}
