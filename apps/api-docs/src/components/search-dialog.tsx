import { resourceUri } from "../reference/uri";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList,
  CommandGroup,
} from "@graindoc/reference/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@graindoc/reference/ui/dialog";
import { KindIcon } from "@graindoc/reference/components/docs-controls";

import { packageHref } from "@graindoc/reference/lib/address";
import { releaseQuery } from "../routes/npm/-release";

import { searchIndex, searchSymbols, type SearchSymbol } from "./search-symbols";

export default function SearchDialog({
  href,
  open,
  setOpen,
}: {
  href: string;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const [input, setInput] = useState("");
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(releaseQuery(href));
  const { release } = data.reference;
  const { data: symbols } = useSuspenseQuery({
    queryKey: ["search", data.key],
    queryFn: () => searchIndex(release.view),
    staleTime: Infinity,
  });
  const results = searchSymbols(symbols, input);

  function select({ id, path }: SearchSymbol) {
    const href = packageHref(release.id, { id, path, entryPoint: release.view.entryPoints()[0] });
    setOpen(false);
    void navigate({ href: resourceUri(href) });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="top-[13dvh] max-w-[min(600px,100vw-24px)] -translate-x-1/2 translate-y-0 transform-none p-1.5 sm:max-w-[min(600px,100vw-24px)]"
      >
        <DialogTitle className="visually-hidden">Search API reference</DialogTitle>
        <Command shouldFilter={false}>
          <CommandInput
            className="h-10"
            autoFocus
            value={input}
            onValueChange={setInput}
            placeholder="Search classes, methods, events…"
          />
          <CommandList className="max-h-[55dvh]">
            <CommandGroup heading={release.id.name}>
              {results.map(({ symbol, label }) => (
                <CommandItem
                  className="min-h-8.5 cursor-pointer px-3 wrap-anywhere data-[selected=true]:bg-tint data-[selected=true]:text-brand [&>svg:last-child]:hidden"
                  key={symbol.id}
                  value={symbol.id}
                  onSelect={() => select(symbol)}
                >
                  <KindIcon kind={symbol.kind} />
                  <span>{label}</span>
                  <small className="ml-auto whitespace-nowrap text-muted-foreground">
                    {symbol.kind}
                    {symbol.overload ? " " + symbol.overload : ""}
                  </small>
                </CommandItem>
              ))}
              {!results.length && <p>No matching declarations</p>}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
