// Opt-in wall-time attribution; nested stages are inclusive, not additive.
const enabled = process.env.GRAIN_PROFILE === "1";
const totals = new Map();
const counters = new Map();
function record(stage, values) {
  if (enabled) process.stderr.write(`GRAIN_PROFILE ${JSON.stringify({stage, ...values})}\n`);
}
function count(name, amount = 1) {
  if (enabled) counters.set(name, (counters.get(name) ?? 0) + amount);
}
function phase(stage) {
  if (!enabled) return () => {};
  const start = performance.now();
  return () => process.stderr.write(`GRAIN_PROFILE ${JSON.stringify({stage, ms: performance.now() - start})}\n`);
}
function wrap(object) {
  if (!enabled) return object;
  return Object.fromEntries(Object.entries(object).map(([name, value]) => [name, typeof value !== "function" ? value : function(...args) {
    const start = performance.now();
    try { return value.apply(object, args); }
    finally {
      const total = totals.get(name) ?? {calls: 0, ms: 0};
      total.calls++; total.ms += performance.now() - start; totals.set(name, total);
    }
  }]));
}
function finish() {
  if (!enabled) return;
  for (const [stage, count] of counters) record(stage, {count});
  for (const [name, total] of totals) process.stderr.write(`GRAIN_PROFILE ${JSON.stringify({stage: `ts.checker.${name}`, ...total})}\n`);
  process.stderr.write(`GRAIN_PROFILE ${JSON.stringify({stage: "ts.node_memory", ...process.memoryUsage(), peak_rss_bytes: process.resourceUsage().maxRSS * 1024})}\n`);
}
module.exports = {enabled, phase, wrap, finish, record, count, reset: () => { totals.clear(); counters.clear(); }};
