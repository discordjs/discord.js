export { DocsProvider, useDocs, type HrefFor, type Resolver } from "./provider";
export {
  Signature,
  TypeExpression,
  Reference,
  Parameter,
  DefaultValue,
  GenericParameter,
  Heritage,
  ReturnType,
} from "./expressions";
export {
  SymbolHeader,
  SymbolKind,
  SymbolName,
  Source,
  Deprecation,
  Event,
  InheritedMember,
  Export,
  Relation,
} from "./symbols";
export { DocNode, Documentation, DocExample } from "./docs";
export { DocSection } from "./doc-section";
export { Identifier } from "./identifier";
export { CopyCode } from "./copy-code";
export { CodeBlock } from "./code-block";
export { ParameterName, LinkedType } from "./inline";
export { DocumentContent, Documentation as DocumentationBody } from "./documentation";
export { Symbol, Parameters, Returns } from "./symbol";
export {
  PackageId,
  EntryPoint,
  TypeReference,
  Release,
  Visibility,
  Overload,
  SymbolSummary,
  Diagnostic,
} from "./metadata";
export { signatureDocs } from "./lib/signature-docs.ts";
export { prepareTypeScript } from "./lib/highlighting";
