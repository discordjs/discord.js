const { createHash } = require('node:crypto');

// Only position-preserving edits to plain, single-line leading JSDoc are
// eligible. Exclude tags, directives, links, escapes and Markdown delimiters.
const prose = /^\/\*\* ([A-Za-z0-9][A-Za-z0-9 .,'-]{0,255}) \*\/$/;
const maxComments = 256;

function commentRange(file, node, markdown, index) {
  if (node.parent !== file || node.jsDoc?.length !== 1) return undefined;
  const comment = node.jsDoc[0];
  const start = comment.getStart(file);
  const end = comment.getEnd();
  if (end > node.getStart(file)) return undefined;
  const match = prose.exec(file.text.slice(start, end));
  if (!match || match[1].trim() !== markdown) return undefined;
  return { start, end, index, markdown };
}

function proof(text, ranges, files) {
  const hash = createHash('sha256');
  hash.update(JSON.stringify([text.length, files]));
  let cursor = 0;
  const edits = [];
  for (const range of ranges) {
    const match = prose.exec(text.slice(range.start, range.end));
    if (!match) return undefined;
    // Exact positions and delimiters are fixed by the ranges and regex.
    hash.update(text.slice(cursor, range.start));
    hash.update('\0');
    cursor = range.end;
    const markdown = match[1].trim();
    if (markdown !== range.markdown) edits.push([range.index, markdown]);
  }
  hash.update(text.slice(cursor));
  return { digest: hash.digest('hex'), edits };
}

function captureProse(file, byNode, nodes, files) {
  const ranges = [];
  for (const [node, index] of byNode) {
    const range = commentRange(file, node, nodes[index].markdown, index);
    if (range) ranges.push(range);
    if (ranges.length >= maxComments) break;
  }
  if (!ranges.length) return undefined;
  ranges.sort((a, b) => a.start - b.start);
  if (ranges.some((range, index) => index && ranges[index - 1].end > range.start)) return undefined;
  const baseline = proof(file.text, ranges, files);
  return baseline && { ranges, digest: baseline.digest };
}

function matchProse(plan, file, files) {
  const current = proof(file.text, plan.ranges, files);
  return current?.digest === plan.digest ? current.edits : undefined;
}

module.exports = { captureProse, matchProse };
