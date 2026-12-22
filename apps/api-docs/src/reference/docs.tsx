import { Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import {
  createTanStackStartAdapter,
  referenceHeaders,
  validateReferenceHref,
} from "@graindoc/reference/tanstack-start";
import { site } from "../catalog";
import { decorate } from "../members/decorate";
import { generate } from "./generate.server";

const extract = createServerFn({ method: "GET" })
  .validator(validateReferenceHref)
  .handler(({ data }) => generate(data));

export const docs = createTanStackStartAdapter({
  site,
  streamAfterMs: false,
  compiler: __EXTRACTOR__,
  development: import.meta.env.DEV,
  extract: (href) => extract({ data: href }),
  decorate,
});

export function ReferenceError() {
  return (
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  );
}

export const headers = referenceHeaders({
  latest: "public, max-age=0, s-maxage=300, stale-while-revalidate=300",
  pinned: "public, max-age=0, s-maxage=31536000",
});
