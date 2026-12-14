// HK-FR-05 — host-relative path → content signature ('missing' for a deleted file), for every file that differs
// from HEAD or lives under .pipeline/. Two snapshots differ exactly where a command wrote.
export type TreeSnapshot = Readonly<Record<string, string>>;
