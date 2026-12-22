import type { FragmentTypeView } from "@graindoc/crawler";

const pairs = new Map([
  ["(", ")"],
  ["<", ">"],
  ["[", "]"],
  ["{", "}"],
]);
type Group = { start: number; close: string; separators: number[] };

// Work on resolved fragments, leaving source offsets and clipboard text alone.
// Only break balanced lists. Ambiguous syntax keeps the source layout and wraps in CSS.
export function layoutSignature(source: string, value: FragmentTypeView): FragmentTypeView {
  if (source.length <= 68 || source.length > 16000 || /[\x60/]/.test(source)) return value;
  const breaks = new Map<number, number>();
  const stack: Group[] = [];
  const unions: number[] = [];
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"' || char === "'") {
      while (++i < source.length && source[i] !== char) {
        if (source[i] === "\\") i++;
      }
      if (i >= source.length) return value;
      continue;
    }
    const close = pairs.get(char);
    const group = stack.at(-1);
    if (close) stack.push({ start: i, close, separators: [] });
    else if (char === ">" && source[i - 1] === "=") continue;
    else if (")>]}".includes(char)) {
      if (!group || group.close !== char) return value;
      stack.pop();
      const { start, separators } = group;
      const width = i - start - 1;
      const depth = stack.length;
      if (depth > 8 || width < 1) continue;
      const multiline = source.slice(start, i).includes("\n");
      const wide = width > 48 || (depth === 0 && (separators.length || char === ")") && width > 16);
      if (!wide && !multiline) continue;
      breaks.set(start + 1, depth + 1);
      for (const offset of separators) breaks.set(offset, depth + 1);
      let end = i;
      while (end > start + 1 && /\s/.test(source[end - 1])) end--;
      breaks.set(end, depth);
    } else if (char === "," || char === ";") group?.separators.push(i + 1);
    else if (!group && (char === "|" || char === "&")) unions.push(i);
  }
  if (stack.length) return value;
  for (const offset of unions) breaks.set(offset, 1);
  if (!breaks.size) return value;

  let offset = 0;
  let whitespace = false;
  const parts: FragmentTypeView["parts"] = [];
  for (const part of value.parts) {
    let text = "";
    for (let i = 0; i < part.text.length; i++, offset++) {
      const indent = breaks.get(offset);
      if (indent !== undefined) {
        if (i && part.targets.length) return value;
        if (text) parts.push({ ...part, text: text.trimEnd() });
        text = "";
        parts.push({ text: "\n" + "  ".repeat(indent), targets: [] });
        whitespace = true;
      }
      if (whitespace && /\s/.test(part.text[i])) continue;
      whitespace = false;
      text += part.text[i];
    }
    if (text) parts.push({ ...part, text });
  }
  return { ...value, parts };
}
