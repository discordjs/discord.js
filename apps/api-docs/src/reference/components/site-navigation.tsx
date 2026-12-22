"use client";

import { Button } from "../../ui/components/button";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from "../../ui/components/navigation-menu";
import { Bookmark, Clock3, Compass, Menu } from "lucide-react";
import { useId } from "react";
import { DocsLink } from "./docs-link";

const destinations = [
  { href: "/", label: "Explore", icon: Compass },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/history", label: "History", icon: Clock3 },
];

function Destinations({ pathname, mobile = false }: { pathname: string; mobile?: boolean }) {
  return (
    <NavigationMenu
      aria-label="Main"
      orientation={mobile ? "vertical" : "horizontal"}
      className={mobile ? "max-w-none" : "flex-none max-[761px]:hidden"}
    >
      <NavigationMenuList className={mobile ? "flex-col items-stretch gap-1" : "gap-1"}>
        {destinations.map(({ href, label, icon: Icon }) => (
          <NavigationMenuItem key={href}>
            <NavigationMenuLink
              active={pathname === href}
              render={<DocsLink href={href} />}
              onClick={(event) => event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover()}
              className="h-9 px-3 font-medium text-muted-foreground hover:text-foreground data-active:bg-accent data-active:font-semibold data-active:text-accent-foreground data-active:hover:bg-accent data-active:focus:bg-accent max-[1101px]:px-2 max-[761px]:h-11 max-[761px]:px-3"
            >
              <Icon aria-hidden="true" />
              {label}
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

export function SiteNavigation({ pathname }: { pathname: string }) {
  const id = useId();
  return (
    <>
      <Destinations pathname={pathname} />
      <div className="order-last min-[761px]:hidden">
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-[40px]"
          aria-label="Main menu"
          popoverTarget={id}
        >
          <Menu className="size-[18px]" aria-hidden="true" />
        </Button>
        <div
          id={id}
          popover="auto"
          className="inset-auto top-14 right-(--gutter) m-0 w-52 rounded-xl border bg-popover p-1 text-popover-foreground shadow-floating min-[761px]:hidden"
        >
          <Destinations pathname={pathname} mobile />
        </div>
      </div>
    </>
  );
}
