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
import "./package-switcher.css";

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
const packages = catalog
  .filter((p) => icons.has(p.name))
  .sort((a, b) => Number(b.name === "discord.js") - Number(a.name === "discord.js"));

function PackageIcon({ name }: { name: string }) {
  const Icon = icons.get(name) ?? Box;
  return (
    <span className="package-glyph">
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
      <PackageIcon name={name ?? ""} />
      <span>
        {!name ? "Packages" : name === "discord-api-types" ? "API Types" : name.replace(/^@discordjs\//, "")}
      </span>
      <ChevronsUpDown size={14} aria-hidden="true" />
    </button>
  );
}

export function PackageMenu({ current }: { current?: string }) {
  return (
    <div
      id="package-menu"
      popover="auto"
      role="navigation"
      aria-label="Switch package"
      onToggle={(e) => {
        if (e.newState !== "open") return;
        const menu = e.currentTarget;
        (menu.querySelector<HTMLElement>("a[aria-current]") ?? menu.querySelector("a"))?.focus({
          preventScroll: true,
        });
      }}
      onClick={(e) => {
        if ((e.target as Element).closest("a")) e.currentTarget.hidePopover();
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        const links = Array.from(e.currentTarget.querySelectorAll("a")).filter(
          (link) => link.getClientRects().length,
        );
        const index = links.indexOf(e.target as HTMLAnchorElement);
        if (index < 0) return;
        e.preventDefault();
        const next = index + (e.key === "ArrowDown" ? 1 : -1);
        links[(next + links.length) % links.length].focus();
      }}
    >
      <div className="package-choices">
        {packages.map((p) => (
          <DocsLink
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
      <div className="mobile-library">
        <DocsLink href="/bookmarks">Bookmarks</DocsLink>
        <DocsLink href="/history">History</DocsLink>
      </div>
      <div className="package-resources">
        <DocsLink href="/explore">Explore npm</DocsLink>
        <a href="https://github.com/discordjs/discord.js">
          GitHub <ArrowUpRight size={14} />
        </a>
      </div>
    </div>
  );
}
