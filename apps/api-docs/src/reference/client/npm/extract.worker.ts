import type { ApiModel, PackageId } from "@graindoc/model";
import maxSatisfying from "semver/ranges/max-satisfying";
import { address, exactVersion } from "../../lib/address.ts";
import { download } from "./archive.ts";
import { choose, entries, type Manifest } from "./entries.ts";
import type { Job, Reply, Result } from "./protocol.ts";
const compiler = import("grain-browser-compiler").catch(() => null);
let exhausted = false;

const registry = "https://registry.npmjs.org/";
async function metadata(name: string, version: string): Promise<Manifest> {
  const res = await fetch(registry + encodeURIComponent(name) + "/" + encodeURIComponent(version), {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("npm could not find " + name + "@" + version + ".");
  const pkg = await res.json() as Manifest;
  if (pkg.name !== name || pkg.version !== version) throw Error("Unexpected npm release.");
  return pkg;
}

async function companion(id: PackageId) {
  const name = "@types/" + id.name.replace(/^@/, "").replace("/", "__");
  const response = await fetch(registry + encodeURIComponent(name), { signal: AbortSignal.timeout(10000) });
  if (!response.ok) return;
  const data = await response.json() as { versions: Record<string, Manifest> };
  const versions = Object.keys(data.versions ?? {});
  const [major, minor] = id.version.split(".");
  const version =
    maxSatisfying(versions, major + "." + minor + ".x") ?? maxSatisfying(versions, major + ".x");
  if (version && data.versions[version].name === name) return data.versions[version];
}

async function source(id: PackageId) {
  const pkg = await metadata(id.name, id.version);
  let files = await download(pkg.dist);
  let provider = pkg;
  if (!Object.keys(files).length && !id.name.startsWith("@types/")) {
    const types = await companion(id);
    if (types) {
      provider = types;
      files = await download(provider.dist);
    }
  }
  return { pkg, provider, files, list: entries(provider, files) };
}

// Keep one source tree for switching subpaths, never a complete history of archives.
let last: { name: string; version: string; pending: ReturnType<typeof source> } | undefined;
function safeLink(value?: string) {
  return typeof value === "string" && /^https?:\/\//i.test(value) ? value : undefined;
}

async function extract({ id, point }: Job): Promise<Result> {
  if (!last || last.name !== id.name || last.version !== id.version) {
    const pending = source(id);
    last = { ...id, pending };
    pending.catch(() => {
      if (last?.pending === pending) last = undefined;
    });
  }
  const { pkg, provider, files, list } = await last.pending;
  const repo = typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url;
  const details = {
    description: typeof pkg.description === "string" ? pkg.description.slice(0, 500) : undefined,
    license: typeof pkg.license === "string" ? pkg.license.slice(0, 80) : undefined,
    homepage: safeLink(pkg.homepage),
    repository: safeLink(
      typeof repo === "string" ? repo.replace(/^git\+/, "").replace(/\.git$/, "") : undefined,
    ),
  };
  const dependencies = Object.entries({ ...provider.dependencies, ...pkg.dependencies }).flatMap(
    ([alias, range]) => {
      const to = address(alias, exactVersion(range) ? range : "latest");
      return to ? [{ from: id, alias, to }] : [];
    },
  );
  const graph = { dependencies };
  const selected = choose(list, point);
  if (!selected)
    return {
      details,
      graph,
      message: point
        ? "This declaration entry is unavailable."
        : "This package has no supported TypeScript declarations.",
    };
  let pkgModel;
  let simplified = false;
  const binding = await compiler;
  if (binding && !exhausted) {
    try {
      const { model }: { model: ApiModel } = JSON.parse(
        binding.default.generate(
          JSON.stringify({ name: id.name, version: id.version, files, entry: selected.file }),
        ),
      );
      pkgModel = model.packages[0];
    } catch (error) {
      // Do not reuse a trapped WASI instance.
      exhausted = error instanceof RangeError || error instanceof WebAssembly.RuntimeError;
    }
  }
  if (!pkgModel?.exports.length) {
    const { fallback } = await import("./typescript-fallback");
    pkgModel = fallback(id, selected.file, files);
    simplified = true;
  }
  if (!pkgModel?.exports.length)
    return { details, graph, message: "No public declarations were found for this entry." };
  const registry = {
    simplified,
    entry_points: list.map((x) => x.point),
    declarations: provider === pkg ? undefined : { name: provider.name, version: provider.version },
  };
  // Keep serialized declaration bodies off the render path. The browser
  // crawler parses only the blocks required for the current symbol.
  const chunks: string[] = [];
  const names: string[] = [];
  const symbols = pkgModel.symbols.map(
    ({ id, kind, name, path, parent, visibility, release, hidden, overload }, i) => {
      const chunk = Math.floor(i / 64);
      if (i % 64 === 0) {
        chunks.push(JSON.stringify(pkgModel.symbols.slice(i, i + 64)));
        names.push("chunks/0000000000000000-" + chunk + ".json");
      }
      return { id, kind, name, path, parent, visibility, release, hidden, overload, chunk };
    },
  );
  for (const item of pkgModel.exports) item.entry_point = selected.point;
  return {
    details,
    graph,
    chunks,
    meta: {
      id,
      language: pkgModel.language,
      exports: pkgModel.exports,
      symbols,
      chunks: names,
      extensions: { ...pkgModel.extensions, registry },
    },
  };
}

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  const reply: Reply = { key: data.key };
  try {
    reply.value = await extract(data);
  } catch (e) {
    reply.error = e instanceof Error ? e.message : "Could not generate declarations.";
  }
  reply.reset = exhausted;
  self.postMessage(reply);
};
