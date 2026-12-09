// The local encrypted database: opening it, its keys, schema migrations, backups, restores, key rotation and wipe.
#[cfg(test)]
mod test_support;

pub(crate) mod backup;
pub(crate) mod device;
pub(crate) mod init;
pub(crate) mod key_recovery;
pub(crate) mod key_storage;
pub(crate) mod keychain;
pub(crate) mod migrations;
pub(crate) mod restore;
pub(crate) mod rotation;
pub(crate) mod snapshots;
pub(crate) mod wipe;
