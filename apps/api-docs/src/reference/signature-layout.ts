import type { FragmentTypeView } from "@graindoc/crawler";

const pairs = new Map([
  ["(", ")"],
  ["<", ">"],
  ["[", "]"],
  ["{", "}"],
]);
type Group = { start: number; close: string; separators: number[] };

type Breaks = Map<number, number>;

function endOfString(source: string, start: number) {
  for (let i = start + 1; i < source.length; i++) {
    if (source[i] === source[start]) return i;
    if (source[i] === "\\") i++;
  }
  return source.length;
}

function wrapGroup(source: string, group: Group, end: number, depth: number, breaks: Breaks) {
  const { start, separators, close } = group;
  const width = end - start - 1;
  if (depth > 8 || width < 1) return;
  const outerList = depth === 0 && (separators.length > 0 || close === ")");
  const limit = outerList ? 16 : 48;
  if (width <= limit && !source.slice(start, end).includes("\n")) return;

  breaks.set(start + 1, depth + 1);
  for (const offset of separators) breaks.set(offset, depth + 1);
  // A trailing comma and the closing delimiter share a single newline.
  while (end > start + 1 && /\s/.test(source[end - 1])) end--;
  breaks.set(end, depth);
}

// Reject ambiguous or unbalanced declarations so CSS can wrap them instead.
function findBreaks(source: string) {
  const breaks: Breaks = new Map();
  const stack: Group[] = [];
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"' || char === "'") {
      i = endOfString(source, i);
      if (i === source.length) return;
      continue;
    }
    const close = pairs.get(char);
    if (close) {
      stack.push({ start: i, close, separators: [] });
      continue;
    }
    if (char === ">" && source[i - 1] === "=") continue;
    if (")>]}".includes(char)) {
      const group = stack.pop();
      if (group?.close !== char) return;
      wrapGroup(source, group, i, stack.length, breaks);
      continue;
    }
    if (char === "," || char === ";") stack.at(-1)?.separators.push(i + 1);
    if (!stack.length && (char === "|" || char === "&")) breaks.set(i, 1);
  }
  if (!stack.length) return breaks;
}

// Preserve link targets and clipboard text. Never split a linked fragment.
function applyBreaks(value: FragmentTypeView, breaks: Breaks) {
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

export function layoutSignature(source: string, value: FragmentTypeView): FragmentTypeView {
  if (source.length <= 68 || source.length > 16000 || /[\x60/]/.test(source)) return value;
  const breaks = findBreaks(source);
  return breaks?.size ? applyBreaks(value, breaks) : value;
}
