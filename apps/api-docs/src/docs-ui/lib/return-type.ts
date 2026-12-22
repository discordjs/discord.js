import type { Signature, TypeExpression, TypeReference } from "@graindoc/model";

// Some producers supply links only on the full signature. Project those
// references onto its return annotation without matching parameter names.
export function returnType(signature: Signature): TypeExpression | undefined {
  const { result_type, result, declared_type, text, excerpt_references } = signature;
  const type = result_type ?? (result && result !== declared_type?.text ? { text: result } : undefined);
  if (!type) return;
  if (!type.text || !excerpt_references?.length) return type;
  const start = text.lastIndexOf(type.text);
  if (start < 0 || !/(?:->|=>|:)\s*$/.test(text.slice(0, start))) return type;

  if (!/^\s*(?:[;:{]|$|where\b)/.test(text.slice(start + type.text.length))) return type;
  const offset = new TextEncoder().encode(text.slice(0, start)).length;
  const limit = offset + new TextEncoder().encode(type.text).length;
  const references = type.references ?? [];
  const extra: TypeReference[] = [];
  for (const ref of excerpt_references) {
    if (!ref.span || ref.span[0] < offset || ref.span[1] > limit) continue;
    const from = ref.span[0] - offset;
    const to = ref.span[1] - offset;
    if (references.some(({ span }) => span && from < span[1] && to > span[0])) continue;
    extra.push({ ...ref, span: [from, to] });
  }
  return extra.length ? { ...type, references: [...references, ...extra] } : type;
}
