import type { PackageKey, Selection } from "../lib/types.ts";
import { PackageTitle } from "./package-tools";

function Line({ width }: { width: string }) {
  return <span className="skeleton-block skeleton-line" style={{ inlineSize: width }} />;
}

function RailSkeleton({ widths }: { widths: string[] }) {
  return (
    <div className="skeleton-rail" aria-hidden="true">
      {widths.map((width, index) => (
        <Line key={index} width={width} />
      ))}
    </div>
  );
}

export function ReferenceTypesSkeleton() {
  return <RailSkeleton widths={["56%", "80%", "68%", "75%"]} />;
}

export function SignatureSkeleton({ showToolbar = true }: { showToolbar?: boolean }) {
  return (
    <div className="skeleton-signature" aria-hidden="true">
      {showToolbar && (
        <div className="skeleton-signature-toolbar">
          <Line width="5rem" />
        </div>
      )}
      <div className="skeleton-signature-source">
        <Line width="86%" />
        <Line width="62%" />
      </div>
    </div>
  );
}

function DeclarationTableSkeleton({ rows }: { rows: string[][] }) {
  return (
    <div className="skeleton-table">
      {rows.map(([name, kind], index) => (
        <div className="skeleton-table-row" key={index}>
          <Line width={name} />
          <Line width={kind} />
        </div>
      ))}
    </div>
  );
}

export function DeclarationSkeleton({ announce = true, overview = false }) {
  return (
    <div aria-busy="true">
      {announce ? (
        <span className="visually-hidden" role="status">
          Loading declaration
        </span>
      ) : null}
      <div className="skeleton-content" aria-hidden="true">
        <span className="skeleton-block skeleton-declaration-title" />
        {overview ? null : <SignatureSkeleton />}
        <DeclarationTableSkeleton
          rows={[
            ["33%", "46%"],
            ["72%", "60%"],
            ["59%", "51%"],
            ["67%", "48%"],
          ]}
        />
      </div>
    </div>
  );
}

export function ReferenceSkeleton({ id, selected }: { id?: PackageKey; selected?: Selection }) {
  return (
    <main id="main" className="reference" aria-busy="true">
      <span className="visually-hidden" role="status">
        Loading package documentation
      </span>
      <div className="reference-grid">
        <div className="package-sidebar">
          <header className="package-heading">
            {id ? (
              <PackageTitle id={id} />
            ) : (
              <div className="package-title" aria-hidden="true">
                <span className="skeleton-block package-mark" />
                <div className="package-identity">
                  <span className="skeleton-block skeleton-package-title" />
                  <span className="skeleton-block skeleton-package-version" />
                </div>
              </div>
            )}
            <div className="package-actions" aria-hidden="true">
              <span className="skeleton-block skeleton-package-action" />
            </div>
            <span className="skeleton-block skeleton-mobile-action" aria-hidden="true" />
          </header>
          <div className="desktop-export-rail" aria-hidden="true">
            <span className="skeleton-block skeleton-search" />
            <RailSkeleton widths={["54%", "85%", "66%", "75%", "57%", "80%"]} />
          </div>
        </div>
        <div className="reference-content">
          <div className="article-toolbar" aria-hidden="true">
            <Line width="7rem" />
          </div>
          <DeclarationSkeleton
            announce={false}
            overview={selected ? !selected.id && !selected.path.length : false}
          />
        </div>
        <div className="reference-context" aria-hidden="true">
          <ReferenceTypesSkeleton />
        </div>
      </div>
    </main>
  );
}
