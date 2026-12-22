//! Single-request Worker ABI. Drop the instance after reading the result.
#![cfg(target_os = "wasi")]
use std::cell::RefCell;
use std::collections::BTreeMap;

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[derive(serde::Deserialize)]
struct Input {
    name: String,
    version: String,
    entry: String,
    files: BTreeMap<String, String>,
    #[serde(default)]
    sources: BTreeMap<String, String>,
    registry: serde_json::Value,
}

#[unsafe(no_mangle)]
pub extern "C" fn reserve(size: usize) -> *mut u8 {
    BUFFER.with_borrow_mut(|buf| {
        buf.resize(size, 0);
        buf.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn generate() -> usize {
    let result = run()
        .unwrap_or_else(|error| serde_json::to_vec(&serde_json::json!({"error":error})).unwrap());
    let len = result.len();
    BUFFER.set(result);
    len
}

// The host compresses one borrowed JSON block synchronously. This avoids
// retaining the entire uncompressed output in linear memory.
#[link(wasm_import_module = "grain")]
unsafe extern "C" {
    fn append_block(ptr: *const u8, length: usize) -> usize;
}

fn run() -> Result<Vec<u8>, String> {
    let input: Input = BUFFER
        .with_borrow(|b| serde_json::from_slice(b))
        .map_err(|e| e.to_string())?;
    BUFFER.set(Vec::new());
    let pkg = grain_extractor_typescript::extract_virtual_reference(
        &input.name,
        &input.version,
        &input.entry,
        input.files,
        input.sources,
        input.name == "discord.js",
    )
    .map_err(|e| e.to_string())?;
    let mut model = grain_core::model(vec![pkg]);
    grain_core::link(&mut model, &Default::default(), &Default::default())
        .map_err(|e| e.to_string())?;
    let package = &model.packages[0];
    if package.symbols.is_empty() {
        return Err("No declarations".into());
    }
    // The last member is an independent index. Keep every overload and
    // the actual export graph, including aliases and dependency targets.
    let size = 64;
    let mut bytes = Vec::new();
    let mut offsets = vec![0];
    for block in package.symbols.chunks(size) {
        bytes.clear();
        serde_json::to_writer(&mut bytes, block).map_err(|e| e.to_string())?;
        // SAFETY: bytes stays live for the call. The host consumes it immediately.
        offsets.push(unsafe { append_block(bytes.as_ptr(), bytes.len()) });
    }
    let summaries: Vec<_> = package
        .symbols
        .iter()
        .map(|s| {
            (
                &s.id,
                &s.name,
                &s.kind,
                &s.path,
                &s.parent,
                &s.visibility,
                &s.release,
                s.hidden,
                s.overload,
            )
        })
        .collect();
    bytes.clear();
    serde_json::to_writer(
        &mut bytes,
        &(
            &package.id,
            &package.exports,
            summaries,
            size,
            input.registry,
        ),
    )
    .map_err(|e| e.to_string())?;
    // SAFETY: the callback synchronously compresses the borrowed index.
    offsets.push(unsafe { append_block(bytes.as_ptr(), bytes.len()) });
    let mut header = serde_json::to_vec(&offsets).map_err(|e| e.to_string())?;
    header.push(b'\n');
    Ok(header)
}
