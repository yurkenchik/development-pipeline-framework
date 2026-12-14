// DST-FR-02 — .pipeline/framework.lock: the tag people read, and the exact commit it was when the host pinned it.
export interface FrameworkLock {
    readonly ref: string;
    readonly commit: string;
}

export const FrameworkLockFile = {
    render(lock: FrameworkLock): string {
        return `# Written by pipeline setup / upgrade — do not edit.\nref ${lock.ref}\ncommit ${lock.commit}\n`;
    },

    parse(text: string): FrameworkLock | null {
        const ref = /^ref\s+(\S+)\s*$/m.exec(text)?.[1];
        const commit = /^commit\s+([0-9a-f]{40})\s*$/m.exec(text)?.[1];
        return ref === undefined || commit === undefined ? null : { ref, commit };
    },
};
