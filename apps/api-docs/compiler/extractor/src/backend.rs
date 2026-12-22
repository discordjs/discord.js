//! Choose before extraction. Compiler errors must not trigger a second compiler.
use std::{env, ffi::OsStr, path::Path};

fn select(request: Option<&OsStr>, compiler: Option<&Path>) -> bool {
    match request.and_then(OsStr::to_str) {
        Some("tsrs") => true,
        Some("bridge" | "node") => false,
        _ => cfg!(feature = "tsrs") && compiler.is_none(),
    }
}

/// Whether a one-shot extraction without a compiler override uses tsrs.
pub fn native_requested() -> bool {
    use_native(None)
}

/// An explicit TypeScript installation selects the bridge unless tsrs was forced.
pub fn use_native(compiler: Option<&Path>) -> bool {
    select(env::var_os("GRAIN_TYPESCRIPT_BACKEND").as_deref(), compiler)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selection_respects_compiler_and_backend_overrides() {
        let compiler = Some(Path::new("custom-typescript"));
        assert_eq!(select(None, None), cfg!(feature = "tsrs"));
        assert!(!select(None, compiler));
        assert!(!select(Some("bridge".as_ref()), None));
        assert!(select(Some("tsrs".as_ref()), compiler));
    }
}
