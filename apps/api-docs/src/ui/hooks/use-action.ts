"use client";

import { startTransition, useActionState, useCallback, useOptimistic, useState, useTransition } from "react";

export type Action<Args extends unknown[] = []> = (...args: Args) => void | Promise<void>;

type FirstArgument<F> = F extends (value: infer V, ...rest: never[]) => void ? V : never;

// Keep the original uncontrolled API. An optimistic control needs a confirmed
// value to return to when its owner declines a change.
export type WithChangeAction<Props, Key extends keyof Props, Event extends keyof Props> = Props &
  (
    | { changeAction?: undefined }
    | (Required<Pick<Props, Key>> & {
        changeAction: Action<[FirstArgument<Props[Event]>]>;
      })
  );

// For local choices whose dependent content should paint with the control.
// The setter is an Action prop and runs inside the control's transition.
export function useOptimisticChoice<T extends string | boolean>(initial: T) {
  const [confirmed, commit] = useState(initial);
  const [value, preview] = useOptimistic(confirmed);
  function changeAction(next: T) {
    preview(next);
    commit(next);
  }
  return [value, changeAction] as const;
}

// Preview every edit immediately, but commit writes in order. A slow earlier
// save must not overwrite a later choice.
export function useValueAction<Value, Next extends Value>(value: Value, action?: Action<[Next]>) {
  const [optimistic, select] = useOptimistic(value, (_: Value, next: Next) => next);
  const [, dispatch, pending] = useActionState((_: void, next: Next) => action?.(next), undefined);

  const change = useCallback(
    (next: Next) => {
      startTransition(() => {
        select(next);
        dispatch(next);
      });
    },
    [dispatch, select],
  );

  return { value: action ? optimistic : value, change, pending };
}

export function useChangeAction<Value, Next extends Value, Details extends { isCanceled: boolean }>(
  value: Value,
  changeAction?: Action<[Next]>,
  onChange?: (value: Next, details: Details) => void,
) {
  const control = useValueAction(value, changeAction);

  function change(next: Next, details: Details) {
    // Base UI cancellation must run synchronously, before the Action.
    onChange?.(next, details);
    if (!details.isCanceled) control.change(next);
  }

  return {
    value: control.value,
    onChange: changeAction ? change : onChange,
    pending: control.pending,
  };
}

export function pendingProps(pending: boolean) {
  return pending ? { "aria-busy": true, "data-pending": "" } : {};
}

export function useClickAction<Event extends { defaultPrevented: boolean }>(
  action?: Action,
  onClick?: (event: Event) => void,
) {
  const [pending, start] = useTransition();
  function click(event: Event) {
    onClick?.(event);
    if (action && !event.defaultPrevented && !pending) start(action);
  }
  return { onClick: action ? click : onClick, pending };
}
