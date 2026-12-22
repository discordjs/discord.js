"use client";

import { startTransition, useActionState, useOptimistic, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { DocSection } from "../../docs-ui/index";
import { CopyCode } from "../../docs-ui/index";


type Display = { text: string; code: ReactNode; canExpand: boolean };

type ViewState = {
  level: number;
  cache: Record<number, Display>;
  ceiling: number;
  simplified: boolean;
  notice: string;
};

const original: ViewState = { level: 0, cache: {}, ceiling: 6, simplified: false, notice: "" };

export function TypeViews({
  href,
  text,
  children,
  tools,
  source,
}: {
  href: string;
  text: string;
  children: ReactNode;
  tools: ReactNode;
  source?: ReactNode;
}) {
  const [state, resolve, pending] = useActionState(async (previous: ViewState, next: number) => {
    const { level, cache } = previous;
    if (!next || cache[next]) return { ...previous, level: next, notice: "" };
    try {
      const {loadSignature}=await import("./load-signature");
      const view=await loadSignature(href,next);
      if (!view) throw new Error();
      if (view.limited || view.text === (cache[level]?.text ?? text)) {
        return {
          ...previous,
          ...(next < 0 ? { simplified: true } : { ceiling: level }),
          notice: view.limited
            ? "Expansion limit reached"
            : next < 0
              ? "Already simplified"
              : "Fully expanded",
        };
      }
      return {
        ...previous,
        cache: { ...cache, [next]: view },
        ceiling: next > 0 && !view.canExpand ? next : previous.ceiling,
        level: next,
        notice: "",
      };
    } catch {
      return { ...previous, notice: "Couldn’t resolve types. Try again." };
    }
  }, original);
  const [level, showLevel] = useOptimistic(state.level);
  const { ceiling, simplified } = state;
  // Only the control previews the requested depth. Copy always uses the visible code.
  const active = state.cache[state.level];
  const notice = pending ? "" : state.notice;
  function select(next: number) {
    startTransition(() => {
      showLevel(next);
      resolve(next);
    });
  }
  const down = level > 0 ? "Collapse one type level" : "Simplify types";
  const up = level < 0 ? "Restore original signature" : "Expand one type level";
  return (
    <DocSection
      className="signature"
      id="signature"
      title="Signature"
      tools={
        <>
          {href && (
            <div className="type-views" role="group" aria-label="Type expansion" aria-busy={pending}>
              <button
                type="button"
                title={down}
                aria-label={down}
                disabled={pending || level <= (simplified ? 0 : -1)}
                onClick={() => select(level - 1)}
              >
                <Minus size={14} />
              </button>
              <button
                type="button"
                className="type-level"
                aria-label={`Type level ${level}. Reset to source`}
                title="Reset to source"
                disabled={pending || !level}
                onClick={() => select(0)}
              >
                {level < 0 ? "−1" : level}
              </button>
              <button
                type="button"
                title={up}
                aria-label={up}
                disabled={pending || level >= ceiling}
                onClick={() => select(level + 1)}
              >
                <Plus size={14} />
              </button>
            </div>
          )}
          {tools}
          <div className="signature-tools">
            {source}
            <CopyCode key={active?.text ?? text} text={active?.text ?? text} />
          </div>
        </>
      }
    >
      {href && (
        <span className={notice ? "type-notice" : "visually-hidden"} role="status">
          {notice ||
            (pending
              ? "Resolving types"
              : level === 0
                ? "Original signature"
                : level < 0
                  ? "Simplified signature"
                  : `Expanded to level ${level}`)}
        </span>
      )}
      {active?.code ?? children}
    </DocSection>
  );
}
