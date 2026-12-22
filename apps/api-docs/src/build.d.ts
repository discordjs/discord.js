declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}
declare const __EXTRACTOR__: string;
declare const __HTML_BUILD__: string;
