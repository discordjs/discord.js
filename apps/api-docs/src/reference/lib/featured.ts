import npm from "./catalog.json";
import type { Registry } from "./address.ts";

const cargo = [
  ["serde", "Serialize and deserialize Rust data structures."],
  ["tokio", "Asynchronous runtime for Rust applications."],
  ["regex", "Search text with regular expressions."],
  ["clap", "Define and parse command-line arguments."],
  ["anyhow", "Handle errors in Rust applications."],
  ["serde_json", "Read and write JSON with Serde."],
  ["rand", "Generate random numbers and sample distributions."],
  ["bytes", "Work with byte buffers."],
  ["itertools", "Additional iterator methods and adaptors."],
];
const pypi = [
  ["requests", "Send HTTP requests and manage sessions."],
  ["httpx", "Synchronous and asynchronous HTTP clients."],
  ["types-requests", "Explore the Python type stubs for Requests."],
  ["flask", "Build web applications with Python."],
  ["pydantic", "Validate data with Python type annotations."],
  ["click", "Create composable command-line interfaces."],
  ["fastapi", "Build web APIs with Python type hints."],
  ["rich", "Format text and tables in the terminal."],
  ["packaging", "Parse Python versions, requirements and metadata."],
  ["django", "Develop database-backed web applications."],
];

function projects(ecosystem: Registry, rows: string[][]) {
  return rows.map(([name, description]) => ({
    ecosystem,
    name,
    description,
    version: "latest",
    category: "",
  }));
}
export const featured = {
  npm,
  cargo: projects("cargo", cargo),
  pypi: projects("pypi", pypi),
};
