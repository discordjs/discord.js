import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

type LayerCardProps = ComponentProps<"div"> & {
  footer: ReactNode;
};

// The raised surface and the tray share one outer edge and shadow.
export function LayerCard({ children, className, footer, ...props }: LayerCardProps) {
  return (
    <div
      data-slot="layer-card"
      className={cn(
        "flex min-w-0 flex-col rounded-xl border bg-layer shadow-surface transition-[border-color,box-shadow]",
        className,
      )}
      {...props}
    >
      <div
        data-slot="layer-card-body"
        className="min-w-0 flex-1 rounded-[calc(var(--radius)+3px)] border-b bg-card p-4 shadow-control"
      >
        {children}
      </div>
      <div data-slot="layer-card-footer" className="min-w-0 px-4 py-1.5">
        {footer}
      </div>
    </div>
  );
}
