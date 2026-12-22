//! Session-only observations. Compare what the compiler actually saw, including
//! failed probes, rather than scanning directories or relying on timestamps.
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    mem::{Discriminant, discriminant},
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::SystemTime,
};
use tsrs_vfs::{Entries, FS, FileInfo, osvfs};

fn digest(bytes: impl AsRef<[u8]>) -> [u8; 32] {
    Sha256::digest(bytes).into()
}

#[derive(PartialEq)]
enum Observation {
    File(bool),
    Directory(bool),
    Read(Option<[u8; 32]>),
    Workspace(Option<[u8; 32]>),
    Entries(Entries),
    Stat(Option<FileInfo>),
    Real(String),
    Canonical(Option<PathBuf>),
}

impl Observation {
    fn unchanged(&self, path: &str) -> bool {
        let fs = osvfs::fs();
        match self {
            Self::File(value) => *value == fs.file_exists(path),
            Self::Directory(value) => *value == fs.directory_exists(path),
            Self::Read(value) => *value == fs.read_file(path).map(digest),
            Self::Workspace(value) => *value == std::fs::read(path).ok().map(digest),
            Self::Entries(value) => *value == fs.get_accessible_entries(path),
            Self::Stat(value) => *value == fs.stat(path),
            Self::Real(value) => *value == fs.realpath(path),
            Self::Canonical(value) => *value == Path::new(path).canonicalize().ok(),
        }
    }
}

#[derive(Default)]
struct Observations {
    probes: HashMap<(String, Discriminant<Observation>), Observation>,
    unstable: bool,
}

#[derive(Default, Clone)]
pub(crate) struct Inputs {
    observations: Option<Arc<Mutex<Observations>>>,
    #[cfg(target_arch = "wasm32")]
    memory: Option<Arc<dyn FS>>,
}

impl Inputs {
    #[cfg(target_arch = "wasm32")]
    pub(crate) fn memory(files: std::collections::BTreeMap<String, String>) -> Self {
        let fs = tsrs_vfs::vfstest::from_map_with_clock(
            files,
            true,
            Arc::new(|| SystemTime::UNIX_EPOCH),
        );
        Self {
            observations: None,
            memory: Some(Arc::new(fs)),
        }
    }

    fn source(&self) -> &dyn FS {
        #[cfg(target_arch = "wasm32")]
        if let Some(fs) = &self.memory {
            return fs.as_ref();
        }
        osvfs::fs()
    }

    pub(crate) fn tracked() -> Self {
        Self {
            observations: Some(Default::default()),
            #[cfg(target_arch = "wasm32")]
            memory: None,
        }
    }

    pub(crate) fn unchanged(&self) -> bool {
        self.observations.as_ref().is_some_and(|data| {
            let data = data.lock().unwrap();
            !data.unstable
                && data
                    .probes
                    .iter()
                    .all(|((path, _), value)| value.unchanged(path))
        })
    }

    fn record(&self, path: &str, value: Observation) {
        if let Some(data) = &self.observations {
            let mut data = data.lock().unwrap();
            let key = (path.into(), discriminant(&value));
            if let Some(previous) = data.probes.get(&key) {
                if previous != &value {
                    data.unstable = true;
                }
            } else {
                data.probes.insert(key, value);
            }
        }
    }

    // Match the worker's package-manager guards even when the compiler
    // resolves a package without consulting the workspace lockfile.
    pub(super) fn workspace(&self, root: &Path) {
        if self.observations.is_none() {
            return;
        }
        // A newly added conventional entry can supersede an additional route.
        self.file_exists(&root.join("index.d.ts").to_string_lossy());
        for dir in root.ancestors() {
            for name in [
                "package.json",
                "tsconfig.json",
                "pnpm-lock.yaml",
                "package-lock.json",
                "yarn.lock",
                "bun.lock",
                "bun.lockb",
            ] {
                let path = dir.join(name);
                let value = std::fs::read(&path).ok().map(digest);
                self.record(&path.to_string_lossy(), Observation::Workspace(value));
            }
        }
    }

    pub(super) fn manifest(&self, path: &Path) -> anyhow::Result<super::TypeScriptManifest> {
        use anyhow::Context;
        let data = self
            .read_file(&path.to_string_lossy())
            .with_context(|| format!("open {}", path.display()))?;
        serde_json::from_str(&data).with_context(|| format!("read {}", path.display()))
    }

    /// Rust-side path resolution can observe symlinks before the compiler
    /// opens their targets. Track those resolutions separately.
    pub(super) fn canonicalize(&self, path: &Path) -> std::io::Result<PathBuf> {
        #[cfg(target_arch = "wasm32")]
        if let Some(fs) = &self.memory {
            let name = path.to_string_lossy();
            if !fs.file_exists(&name) {
                return Err(std::io::Error::new(
                    std::io::ErrorKind::NotFound,
                    format!("missing virtual file {name}"),
                ));
            }
            return Ok(fs.realpath(&name).into());
        }
        let result = path.canonicalize();
        if self.observations.is_some() {
            self.record(
                &path.to_string_lossy(),
                Observation::Canonical(result.as_ref().ok().cloned()),
            );
        }
        result
    }
}

impl FS for Inputs {
    fn use_case_sensitive_file_names(&self) -> bool {
        self.source().use_case_sensitive_file_names()
    }

    fn file_exists(&self, path: &str) -> bool {
        let value = self.source().file_exists(path);
        self.record(path, Observation::File(value));
        value
    }

    fn directory_exists(&self, path: &str) -> bool {
        let value = self.source().directory_exists(path);
        self.record(path, Observation::Directory(value));
        value
    }

    fn read_file(&self, path: &str) -> Option<String> {
        let value = self.source().read_file(path);
        if self.observations.is_some() {
            self.record(path, Observation::Read(value.as_ref().map(digest)));
        }
        value
    }

    fn get_accessible_entries(&self, path: &str) -> Entries {
        let value = self.source().get_accessible_entries(path);
        if self.observations.is_some() {
            self.record(path, Observation::Entries(value.clone()));
        }
        value
    }

    fn stat(&self, path: &str) -> Option<FileInfo> {
        let value = self.source().stat(path);
        if self.observations.is_some() {
            self.record(path, Observation::Stat(value.clone()));
        }
        value
    }

    fn realpath(&self, path: &str) -> String {
        let value = self.source().realpath(path);
        if self.observations.is_some() {
            self.record(path, Observation::Real(value.clone()));
        }
        value
    }

    fn write_file(&self, _: &str, _: &str) -> Result<(), String> {
        Err("read-only extraction".into())
    }
    fn append_file(&self, _: &str, _: &str) -> Result<(), String> {
        Err("read-only extraction".into())
    }
    fn remove(&self, _: &str) -> Result<(), String> {
        Err("read-only extraction".into())
    }
    fn chtimes(&self, _: &str, _: SystemTime, _: SystemTime) -> Result<(), String> {
        Err("read-only extraction".into())
    }
}
