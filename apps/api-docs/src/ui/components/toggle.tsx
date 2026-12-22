"use client";

import { pendingProps, useChangeAction, type WithChangeAction } from "../hooks/use-action";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-1 rounded-lg text-sm font-medium whitespace-nowrap transition-all outline-none hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-pressed:bg-accent aria-pressed:text-accent-foreground dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        segment:
          "rounded-md text-muted-foreground hover:bg-background aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-control aria-pressed:ring-1 aria-pressed:ring-border",
        joined:
          "gap-2 data-[size=lg]:h-10.5 data-[size=default]:h-8.5 border-input bg-card text-muted-foreground hover:bg-muted aria-pressed:bg-secondary aria-pressed:text-foreground aria-pressed:font-semibold aria-pressed:shadow-pressed group-data-horizontal/toggle-group:not-first:border-l group-data-vertical/toggle-group:not-first:border-t",
        choice:
          "gap-2 border border-transparent text-muted-foreground aria-pressed:border-input aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-control",
        outline: "border border-input bg-transparent hover:bg-muted",
      },
      size: {
        icon: "size-7 p-0",
        default: "h-9 min-w-9 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        sm: "h-7 min-w-7 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 min-w-11 px-4 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant = "default",
  size = "default",
  pressed,
  onPressedChange,
  changeAction,
  ...props
}: WithChangeAction<TogglePrimitive.Props, "pressed", "onPressedChange"> &
  VariantProps<typeof toggleVariants>) {
  const change = useChangeAction(pressed, changeAction, onPressedChange);
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      pressed={change.value}
      onPressedChange={change.onChange}
      {...pendingProps(change.pending)}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
