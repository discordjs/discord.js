"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const threshold = 120;
const overscan = 8;

// Keep small lists fully searchable in the browser. Only very large groups
// use fixed-height rows and spacers, measured against the current font size.
export function ScrollList<T>({
  items,
  label,
  activeIndex = -1,
  children,
}: {
  items: T[];
  label: string;
  activeIndex?: number;
  children: (item: T, index: number) => ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const virtual = items.length > threshold;
  const [range, setRange] = useState({ first: 0, last: 32 });

  useLayoutEffect(() => {
    const element = list.current!;
    function measure(reveal: boolean) {
      const row = element.querySelector("li");
      if (!row || !element.clientHeight) return;
      const height = row.getBoundingClientRect().height;
      if (!height) return;
      if (reveal && activeIndex >= 0) {
        const active = virtual ? null : element.children[activeIndex].getBoundingClientRect();
        const offset = active
          ? active.top - element.getBoundingClientRect().top
          : activeIndex * height - element.scrollTop;
        const size = active?.height ?? height;
        // A visible target should stay under the pointer when the new article arrives.
        if (offset < 0 || offset + size > element.clientHeight) {
          const inset = Math.max(0, (element.clientHeight - size) / 2);
          element.scrollTop += offset - (virtual ? Math.floor(inset / height) * height : inset);
        }
      }
      if (!virtual) return;
      const first = Math.max(0, Math.floor(element.scrollTop / height) - overscan);
      const last = Math.min(
        items.length,
        Math.ceil((element.scrollTop + element.clientHeight) / height) + overscan,
      );
      setRange((old) => (old.first === first && old.last === last ? old : { first, last }));
    }
    const onScroll = () => measure(false);
    measure(true);
    const observer = new ResizeObserver(() => measure(true));
    observer.observe(element);
    if (virtual) element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", onScroll);
    };
  }, [activeIndex, items.length, virtual]);

  const { first, last } = virtual ? range : { first: 0, last: items.length };
  return (
    <ul
      className="scroll-list"
      data-virtual={virtual}
      ref={list}
      aria-label={label}
      style={
        virtual
          ? ({ "--before": first, "--after": Math.max(0, items.length - last) } as CSSProperties)
          : undefined
      }
    >
      {items.slice(first, last).map((item, offset) => {
        const index = first + offset;
        return (
          <li key={index} aria-posinset={index + 1} aria-setsize={items.length}>
            {children(item, index)}
          </li>
        );
      })}
    </ul>
  );
}
