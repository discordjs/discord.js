import type * as Grain from "@graindoc/model";
import { Suspense } from "react";
import { CodeBlock } from "./code-block";
import { renderNode, Documentation as Body } from "./documentation";
import { useDocs } from "./provider";
import { publicDocs } from "./lib/documentation.ts";

export function DocNode({ value }: { value: Grain.DocNode }) {
  const { hrefFor } = useDocs();
  return <Suspense fallback={null}>{renderNode(value, hrefFor)}</Suspense>;
}
export function Documentation({ value }: { value: Grain.Documentation }) {
  const { hrefFor } = useDocs();
  return (
    <Suspense fallback={<p>{value.summary}</p>}>
      <Body documentation={publicDocs(value)} hrefFor={hrefFor} />
    </Suspense>
  );
}
export function DocExample({ value }: { value: Grain.DocExample }) {
  return (
    <Suspense fallback={<pre>{value.code}</pre>}>
      <CodeBlock text={value.code} language={value.language} />
    </Suspense>
  );
}
