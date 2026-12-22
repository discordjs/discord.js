declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}
declare const __EXTRACTOR__: string;
