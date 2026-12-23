import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Scripts, Outlet } from "@tanstack/react-router";
import { Navigation } from "../components/navigation";
import { Shell } from "../components/shell";
import css from "../style.css?url";
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "robots", content: "noindex,nofollow" },
      { title: "discord.js · API Reference" },
    ],
    links: [
      { rel: "stylesheet", href: css },
      { rel: "icon", href: "data:," },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{document.documentElement.dataset.theme=localStorage.getItem("grain.theme")==="dark"?"dark":"light"}catch{}',
          }}
        />
      </head>
      <body>
        <Navigation>
          <Shell>
            <Outlet />
          </Shell>
        </Navigation>
        <Scripts />
      </body>
    </html>
  ),
});
