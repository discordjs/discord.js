"use client";

import { useClickAction, pendingProps } from "../ui/hooks/use-action";
import { useCopy } from "../ui/hooks/use-copy";
import { Check, Clipboard } from "lucide-react";

export function CopyCode({ text }: { text: string }) {
  const { copied, failed, copyAction } = useCopy(2400);
  const click = useClickAction(() => copyAction(text));
  return (
    <>
      <button
        type="button"
        className="copy-button"
        onClick={click.onClick}
        disabled={click.pending}
        {...pendingProps(click.pending)}
      >
        {copied ? <Check aria-hidden="true" /> : <Clipboard aria-hidden="true" />}
        <span>{copied ? "Copied" : failed ? "Try again" : "Copy"}</span>
      </button>
      <span className="visually-hidden" role="status">
        {copied ? "Code copied to clipboard." : failed ? "Could not copy the code." : ""}
      </span>
    </>
  );
}
