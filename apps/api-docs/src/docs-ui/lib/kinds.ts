const groups: Record<string, readonly [plural: string, label: string, icon: string, tone: string]> = {
  struct: ["Structs", "Struct", "symbol-struct", "blue"],
  union: ["Unions", "Union", "symbol-structure", "blue"],
  implementation: ["Implementations", "Implementation", "type-hierarchy-sub", "blue"],
  trait: ["Traits", "Trait", "symbol-interface", "green"],
  "trait-alias": ["Trait aliases", "Trait alias", "symbol-interface", "green"],
  macro: ["Macros", "Macro", "symbol-snippet", "pink"],
  "procedural-macro": ["Procedural macros", "Procedural macro", "symbol-snippet", "pink"],
  "struct-field": ["Fields", "Field", "symbol-field", "green"],
  field: ["Fields", "Field", "symbol-field", "green"],
  "enum-member": ["Variants", "Enum member", "symbol-enum-member", "amber"],
  "associated-type": ["Associated types", "Associated type", "symbol-type-parameter", "blue"],
  "associated-constant": ["Associated constants", "Associated constant", "symbol-constant", "pink"],
  function: ["Functions", "Function", "symbol-function", "violet"],
  method: ["Methods", "Method", "symbol-method", "violet"],
  constructor: ["Constructors", "Constructor", "symbol-constructor", "violet"] as const,
  "call-signature": ["Call signatures", "Call signature", "symbol-method", "violet"],
  "index-signature": ["Index signatures", "Index signature", "symbol-key", "blue"],
  "type-alias": ["Types", "Type", "symbol-type-parameter", "blue"],
  interface: ["Interfaces", "Interface", "symbol-interface", "green"],
  class: ["Classes", "Class", "symbol-class", "amber"],
  enum: ["Enums", "Enum", "symbol-enum", "amber"],
  namespace: ["Namespaces", "Namespace", "symbol-namespace", "pink"],
  variable: ["Variables", "Variable", "symbol-variable", "blue"],
  constant: ["Constants", "Constant", "symbol-constant", "blue"],
  static: ["Statics", "Static", "symbol-variable", "blue"],
  property: ["Properties", "Property", "symbol-property", "green"],
  getter: ["Getters", "Getter", "symbol-property", "green"],
  setter: ["Setters", "Setter", "symbol-property", "green"],
  module: ["Modules", "Module", "symbol-module", "pink"],
  "external-crate": ["External crates", "External crate", "symbol-package", "pink"],
  "external-type": ["External types", "External type", "symbol-reference", "blue"],
  primitive: ["Primitives", "Primitive", "symbol-keyword", "blue"],
  "lifetime-parameter": ["Lifetimes", "Lifetime", "symbol-parameter", "amber"],
  "re-export": ["Re-exports", "Re-export", "symbol-reference", "neutral"],
  "const-parameter": ["Const parameters", "Const parameter", "symbol-constant", "blue"],
  "type-parameter": ["Type parameters", "Type parameter", "symbol-type-parameter", "blue"],
};
export function kindInfo(kind?: string) {
  const [plural, label, icon, tone] =
    kind && Object.hasOwn(groups, kind)
      ? groups[kind]
      : ["Other exports", kind?.replaceAll("-", " ") || "Re-export", "symbol-reference", "neutral"];
  return { plural, label, icon, tone };
}
export function sortGroups(a: string, b: string) {
  const order = Object.values(groups).map((group) => group[0]);
  return (order.indexOf(a) < 0 ? 99 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 99 : order.indexOf(b));
}
