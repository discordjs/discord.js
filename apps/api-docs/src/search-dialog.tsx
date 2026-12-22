import { useState } from "react";
import { useNavigate } from "react-router";
import { Command, CommandInput, CommandItem, CommandList, CommandGroup } from "@graindoc/reference/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@graindoc/reference/ui/dialog";
import { Boxes } from "lucide-react";
import { KindIcon } from "@graindoc/reference/components/docs-controls";

import { packageHref } from "@graindoc/reference/lib/address";
import type { Release } from "@graindoc/reference/lib/types";

export default function SearchDialog({
  release,
  open,
  setOpen,
}: {
  release?: Release;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const [input, setInput] = useState("");
  const navigate = useNavigate();
  function go(href: string) {
    setOpen(false);
    navigate(href);
  }
  const q = input.trim().toLowerCase();
  const results =
    open && release
      ? release.view.meta.symbols
          .flatMap((s) => {
            if (s.hidden || s.visibility !== "public" || s.kind === "type-parameter" || !s.path.length)
              return [];
            const label = s.path.join(".");
            const match = label.toLowerCase().indexOf(q);
            if (match < 0 || (!q && s.path.length > 1)) return [];
            const rank = label.toLowerCase() === q ? 0 : s.name.toLowerCase() === q ? 1 : match === 0 ? 2 : 3;
            return [{ label, rank, s }];
          })
          .sort((a, b) => a.rank - b.rank || a.label.length - b.label.length)
          .slice(0, 24)
      : [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="symbol-command">
        <DialogTitle className="visually-hidden">Search API reference</DialogTitle>
        <Command shouldFilter={false}>
          <CommandInput
            autoFocus
            value={input}
            onValueChange={setInput}
            placeholder="Search classes, methods, events…"
          />
          <CommandList>
            {release && (
              <CommandGroup heading={release.id.name}>
                {results.map(({ s, label }) => (
                  <CommandItem
                    key={s.id}
                    value={s.id}
                    onSelect={() =>
                      go(
                        packageHref(release.id, {
                          path: s.path,
                          id: s.id,
                          entryPoint: release.view.entryPoints()[0],
                        }),
                      )
                    }
                  >
                    <KindIcon kind={s.kind} />
                    <span>{label}</span>
                    <small>
                      {s.kind}
                      {s.overload ? " " + s.overload : ""}
                    </small>
                  </CommandItem>
                ))}
                {!results.length && <p>No matching declarations</p>}
              </CommandGroup>
            )}
            <CommandItem value="npm" onSelect={() => go("/explore?q=" + encodeURIComponent(input))}>
              <Boxes />
              Search npm packages
            </CommandItem>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
