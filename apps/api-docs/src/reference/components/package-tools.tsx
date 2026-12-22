import { DocsLink } from "./docs-link";
import type { EntryPoint } from "@graindoc/model";
import type { PackageKey, Details } from "../lib/types.ts";
import { ArrowUpRight, BookOpen, GitBranch, Scale, SquareArrowOutUpRight } from "lucide-react";
import { packageHref } from "../lib/address.ts";
import { SavePackage, Remember } from "./library";
import type { EntryTable } from "../lib/exports.ts";
import { EntryPicker } from "./entry-picker";
import { VersionPicker } from "./docs-controls";
import { PackageMark } from "./package-mark";

export function PackageTitle({ id }: { id: PackageKey }) {
  return (
    <div className="package-title">
      <PackageMark name={id.name} ecosystem={id.ecosystem} />
      <div className="package-identity">
        <h1>
          <DocsLink href={packageHref(id)}>
            {id.name.startsWith("@") ? (
              <>
                <span className="scope">{id.name.split("/")[0]}/</span>
                {id.name.split("/")[1]}
              </>
            ) : (
              id.name
            )}
          </DocsLink>
        </h1>
        <VersionPicker id={id} />
      </div>
    </div>
  );
}

export function PackageHeading({
  id,
  details,
  points,
  entryPoint,
  children,
}: {
  id: PackageKey;
  details: Details;
  points?: EntryTable;
  entryPoint?: EntryPoint;
  children?: React.ReactNode;
}) {
  const item = { ...id, description: details.description ?? "" };
  return (
    <header className="package-heading">
      <Remember item={item} />
      <PackageTitle id={id} />
      <div className="package-actions">
        <PackageActions {...{ id, details, points, entryPoint }} />
      </div>
      {children}
    </header>
  );
}

export function PackageActions({
  id,
  details,
  points,
  entryPoint,
}: {
  id: PackageKey;
  details: Details;
  points?: EntryTable;
  entryPoint?: EntryPoint;
}) {
  const item = { ...id, description: details.description ?? "" };
  return (
    <>
      {points && (points.paths.length > 1 || points.paths[0]?.length > 2 || entryPoint) && (
        <EntryPicker id={id} points={points} current={entryPoint} />
      )}
      <DocsLink
        className="npm-link"
        href={
          id.ecosystem === "pypi"
            ? "https://pypi.org/project/" + id.name + "/" + id.version + "/"
            : id.ecosystem === "cargo"
              ? "https://crates.io/crates/" + id.name + "/" + id.version
              : "https://www.npmjs.com/package/" + id.name + "/v/" + id.version
        }
        target="_blank"
        rel="noreferrer"
      >
        {id.ecosystem === "pypi" ? "PyPI" : id.ecosystem === "cargo" ? "crates.io" : "npm"}{" "}
        <ArrowUpRight aria-hidden="true" />
      </DocsLink>
      <SavePackage item={item} />
    </>
  );
}

export function PackageLinks({ details, types }: { details: Details; types?: PackageKey }) {
  return (
    <section className="package-links">
      <h2 className="rail-title">Package details</h2>
      {details.license && (
        <div>
          <Scale />
          {details.license}
        </div>
      )}
      {details.homepage && (
        <DocsLink href={details.homepage} rel="noreferrer" target="_blank">
          <BookOpen />
          Homepage
          <ArrowUpRight />
        </DocsLink>
      )}
      {details.repository && (
        <DocsLink href={details.repository} rel="noreferrer" target="_blank">
          <GitBranch />
          Repository
          <ArrowUpRight />
        </DocsLink>
      )}
      {types && (
        <DocsLink href={packageHref(types)}>
          <SquareArrowOutUpRight />
          {types.name}@{types.version}
          <ArrowUpRight />
        </DocsLink>
      )}
      {!details.license && !details.homepage && !details.repository && !types && (
        <div>
          <BookOpen />
          Package metadata
        </div>
      )}
    </section>
  );
}
