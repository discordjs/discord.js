import {
  eq,
  ne,
  symbols as s,
  Visibility,
  Package,
  select,
  type Statement,
  type SelectionPlan,
  type Plan,
} from "@graindoc/aql";
import { createPackageView, type FragmentPackage } from "@graindoc/crawler";
import { connect } from "@graindoc/crawler/aql";

export const visible = [eq(s.visibility, Visibility.Public), ne(s.hidden, true)] as const;

export async function query<T>(
  view: FragmentPackage,
  read: (db: ReturnType<typeof connect>) => Promise<T>,
) {
  const db = connect();
  try {
    db.attach(view);
    return await read(db);
  } finally {
    db.close();
  }
}

type Release = { name: string; version: string; alias: string };
type Catalog = {
  packages: readonly string[];
  releases: (name: string) => Promise<Release[]>;
  load: (release: Release) => Promise<FragmentPackage>;
};

const packages = select(Package);
// Bare symbols and membersOf normally use a single default attachment.
// Here they span the same catalog as named collections such as Method.
function scope(side: SelectionPlan): SelectionPlan {
  return side.packages || side.scope ? side : { ...side, scope: packages.plan };
}
function acrossCatalog(plan: Plan): Plan {
  return "join" in plan ? { ...plan, left: scope(plan.left), right: scope(plan.right) } : scope(plan);
}

function metadata({ name, version }: Pick<Release, "name" | "version">) {
  return createPackageView(
    {
      id: { name, version, ecosystem: "npm" },
      language: "typescript",
      symbols: [],
      exports: [],
      chunks: [],
    },
    () => {
      throw Error("Metadata has no declarations");
    },
  );
}

export function createDatabase(catalog: Catalog) {
  async function run<T>(statements: readonly Statement<T>[], first: boolean) {
    const connection = connect();
    try {
      const queries = statements.map((statement) => ({
        ...statement,
        plan: acrossCatalog(statement.plan),
      }));
      const sides = queries.flatMap(({ plan }) => ("join" in plan ? [plan.left, plan.right] : [plan]));
      const scopes = new Set(sides.map((side) => (side.packages ? side : side.scope!)));

      // Push only name predicates into discovery. AQL evaluates them, and
      // evaluates the complete statement again against the actual releases.
      for (const name of catalog.packages) connection.attach(metadata({ name, version: "" }), name);
      const names = new Set<string>();
      for (const selection of scopes) {
        const filters = selection.filters.filter((f) => f.column.key === "name");
        const rows = await connection.all({ ...packages, plan: { ...packages.plan, filters } });
        for (const row of rows) names.add(row.name);
      }
      for (const name of catalog.packages) connection.detach(name);
      const releases = (await Promise.all([...names].map(catalog.releases))).flat();
      const sources = new Map(releases.map((release) => [release.alias, release]));
      const views = new Map([...sources].map(([alias, release]) => [alias, metadata(release)]));
      for (const [alias, view] of views) connection.attach(view, alias);

      // Resolve package scopes with AQL before opening any symbol indexes.
      const needed = new Set<string>();
      for (const selection of new Set(sides.map((side) => side.scope))) {
        if (!selection) continue;
        const rows = await connection.all({ ...packages, plan: selection });
        for (const row of rows) needed.add(row.alias);
      }
      if (needed.size) {
        await Promise.all(
          [...needed].map(async (alias) => {
            views.set(alias, await catalog.load(sources.get(alias)!));
          }),
        );
        // Preserve the original attachment order for ties and limits.
        for (const alias of sources.keys()) connection.detach(alias);
        for (const [alias, view] of views) connection.attach(view, alias);
      }
      return await Promise.all(
        queries.map((q) =>
          connection.all(first ? { ...q, plan: { ...q.plan, count: Math.min(1, q.plan.count ?? 1) } } : q),
        ),
      );
    } finally {
      connection.close();
    }
  }
  return {
    async all<T>(statement: Statement<T>) {
      return (await run([statement], false))[0];
    },
    async get<T>(statement: Statement<T>): Promise<T | undefined> {
      return (await run([statement], true))[0][0];
    },
    async batch<T>(statements: readonly Statement<T>[]): Promise<(T | undefined)[]> {
      return (await run(statements, true)).map((rows) => rows[0]);
    },
  };
}
