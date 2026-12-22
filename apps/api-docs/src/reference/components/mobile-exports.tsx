"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ListTree, X } from "lucide-react";

export function MobileExports({ children, selection }: { children: React.ReactNode; selection: string }) {
  const drawer = useRef<HTMLDivElement>(null);
  const actions = useRef<Dialog.Root.Actions>(null);
  const [visited, setVisited] = useState(false);
  useLayoutEffect(() => {
    if (drawer.current) actions.current?.close();
  }, [selection]);
  return (
    <Dialog.Root
      actionsRef={actions}
      onOpenChange={(open) => {
        if (open) setVisited(true);
      }}
    >
      <Dialog.Trigger className="secondary-button mobile-export-trigger">
        <ListTree aria-hidden="true" />
        Exports
      </Dialog.Trigger>
      {/* Preserve the filter on reopen without mounting a second rail on desktop. */}
      <Dialog.Portal keepMounted={visited}>
        <Dialog.Backdrop className="drawer-backdrop" />
        <Dialog.Popup
          className="export-drawer"
          ref={drawer}
          initialFocus={(interaction) =>
            interaction === "keyboard"
              ? (drawer.current?.querySelector<HTMLInputElement>("input[name=q]") ?? true)
              : true
          }
        >
          <div className="drawer-heading">
            <Dialog.Title>Exports</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Close exports">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
