import {
  ArrowUpRight,
  Box,
  Braces,
  Check,
  ChevronsUpDown,
  Globe,
  Hammer,
  Layers,
  Text,
  Wrench,
  Radio,
} from "lucide-react";
import { DocsLink } from "@graindoc/reference/components/docs-link";
import { catalog } from "./catalog";
import type { KeyboardEvent, ToggleEvent } from "react";

const icons = new Map([
  ["discord.js", Box],
  ["discord-api-types", Braces],
  ["@discordjs/builders", Hammer],
  ["@discordjs/rest", Globe],
  ["@discordjs/ws", Radio],
  ["@discordjs/collection", Layers],
  ["@discordjs/formatters", Text],
  ["@discordjs/util", Wrench],
]);
function packageLabel(name?: string) {
  if (!name) return "Packages";
  if (name === "discord-api-types") return "API Types";
  return name.replace(/^@discordjs\//, "");
}

function PackageIcon({ name, primary = false }: { name?: string; primary?: boolean }) {
  const Icon = icons.get(name ?? "") ?? Box;
  const colors = primary
    ? "bg-brand text-paper"
    : "bg-canvas text-muted-foreground group-aria-[current=true]:bg-paper group-aria-[current=true]:text-brand";
  return (
    <span className={`grid size-6 flex-none place-items-center rounded-lg ${colors}`}>
      <Icon aria-hidden="true" size={16} />
    </span>
  );
}

export function PackageTrigger({ name }: { name?: string }) {
  return (
    <button
      type="button"
      className="package-trigger"
      popoverTarget="package-menu"
      aria-label={name ? "Switch package, current package " + name : "Switch package"}
      title={name ?? "Switch package"}
    >
      <PackageIcon name={name} primary />
      <span className="truncate max-[481px]:hidden">{packageLabel(name)}</span>
      <ChevronsUpDown className="ml-auto flex-none text-muted-foreground" size={14} aria-hidden="true" />
    </button>
  );
}

// Native popovers handle dismissal and restore focus to the trigger.
function focusCurrent(event: ToggleEvent<HTMLDivElement>) {
  if (event.newState !== "open") return;
  const menu = event.currentTarget;
  const current = menu.querySelector<HTMLAnchorElement>("a[aria-current]");
  (current ?? menu.querySelector("a"))?.focus({ preventScroll: true });
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const links = Array.from(event.currentTarget.querySelectorAll("a")).filter(
    (link) => link.getClientRects().length,
  );
  const index = links.indexOf(event.target as HTMLAnchorElement);
  if (index < 0) return;
  event.preventDefault();
  const next = index + (event.key === "ArrowDown" ? 1 : -1);
  links[(next + links.length) % links.length].focus();
}

const menuLink = [
  "group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-ink",
  "hover:bg-canvas hover:text-brand focus-visible:bg-canvas focus-visible:text-brand",
  "aria-[current=true]:bg-tint aria-[current=true]:text-brand",
].join(" ");

export function PackageMenu({ current }: { current?: string }) {
  return (
    <div
      id="package-menu"
      popover="auto"
      role="navigation"
      aria-label="Switch package"
      className="package-panel"
      onToggle={focusCurrent}
      onKeyDown={moveFocus}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) event.currentTarget.hidePopover();
      }}
    >
      <div>
        {catalog.map((p) => (
          <DocsLink
            className={menuLink}
            key={p.name}
            href={"/npm/" + p.name}
            aria-current={current === p.name ? "true" : undefined}
          >
            <PackageIcon name={p.name} />
            <span>{p.name}</span>
            {current === p.name && <Check aria-hidden="true" size={15} />}
          </DocsLink>
        ))}
      </div>
      <div className="hidden justify-between border-t border-border pt-1 narrow:flex">
        <DocsLink className={menuLink} href="/bookmarks">
          Bookmarks
        </DocsLink>
        <DocsLink className={menuLink} href="/history">
          History
        </DocsLink>
      </div>
      <div className="flex border-t border-border pt-1">
        <a className={menuLink} href="https://github.com/discordjs/discord.js">
          GitHub <ArrowUpRight size={14} />
        </a>
      </div>
    </div>
  );
}
