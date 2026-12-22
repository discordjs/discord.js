// A Python console transcript displays both input and output. Copy just its input.
export function exampleCopyText(text: string, language?: string): string {
  if (!/^(python3?|py|pycon)$/i.test(language ?? "") || !/^\s*>>> /.test(text)) return text;

  const input = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(">>> ") || line.startsWith("... ")) input.push(line.slice(4));
    else if (!line.trim()) input.push(line);
  }
  return input.join("\n").replace(/\n$/, "");
}
