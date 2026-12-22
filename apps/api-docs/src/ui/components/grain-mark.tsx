import type { ComponentProps } from "react";

export function GrainMark(props: ComponentProps<"svg">) {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor" {...props}>
      <path d="M1 12 18 2l17 10-7 4-10-6-10 6zM1 15l7 4v10l-7-4zM10.5 17.5 18 13l7.5 4.5L18 22zM10.5 21l6 3.5V34l-6-3.5zM19.5 24.5 35 15v10l-15.5 9z" />
    </svg>
  );
}
