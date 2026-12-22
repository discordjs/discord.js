import type { Job, Reply, Result } from "./protocol.ts";

let compiler: Worker | undefined;
let idle: number | undefined;
let serial = 0;
function refresh() {
  clearTimeout(idle);
  idle = window.setTimeout(stop, 180000);
}
const jobs = new Map<
  string,
  { resolve: (data: Result) => void; reject: (error: Error) => void; timer: number }
>();
function stop() {
  clearTimeout(idle);
  compiler?.terminate();
  compiler = undefined;
  for (const job of jobs.values()) {
    clearTimeout(job.timer);
    job.reject(Error("The browser compiler stopped. Retry the package to restart it."));
  }
  jobs.clear();
}
export function preloadNpm() {
  if (typeof Worker === "undefined") return;
  refresh();
  if (compiler) return;
  const worker = new Worker(new URL("./extract.worker.ts", import.meta.url), {
    type: "module",
    name: "Graindoc npm",
  });
  compiler = worker;
  worker.onerror = () => {
    if (compiler === worker) stop();
  };
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    const job = jobs.get(data.key);
    if (!job) return;
    clearTimeout(job.timer);
    jobs.delete(data.key);
    if (data.value) job.resolve(data.value);
    else job.reject(Error(data.error));
    if (data.reset && !jobs.size) stop();
  };
}
export function generate(job: Job) {
  return new Promise<Result>((resolve, reject) => {
    preloadNpm();
    if (!compiler) throw Error("A browser with Web Worker support is required.");
    const key = String(++serial);
    jobs.set(key, { resolve, reject, timer: window.setTimeout(stop, 60000) });
    compiler.postMessage({ ...job, key });
  });
}
