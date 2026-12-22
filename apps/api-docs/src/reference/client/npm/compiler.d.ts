declare module "grain-browser-compiler" {
  const binding: { generate(input: string): string };
  export default binding;
}
