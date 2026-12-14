> **Status:** how a framework version is released (DST-FR-14, OP-D8).
> **Last updated at:** 2026-12-14

# Release pipeline

Releases are cut from `main`, by the owner. A tag is never moved or deleted once pushed: projects' lock files would refuse it (DST-FR-02).

## Steps

1. **Pick the number** by its effect on projects ([`versions/README.md`](versions/README.md)): major / minor / patch.
2. **Write `versions/<X.Y.Z>.md`** — the 7 sections, with `**Bump:** …` in Compatibility.
3. **Add the index row** in `versions/README.md`.
4. **Run the check:**
   ```
   node engine/tools/release-check.ts <X.Y.Z>
   ```
   It refuses unless the notes and the row are there, the declared bump matches the numbers, the version is new and higher than every tag, and every command in [`release.json`](release.json) passes (engine tests, type check, `constraints.json` and `registry.json` current).
5. **Commit** the notes and the row (`Released v<X.Y.Z>`), then **tag and push**:
   ```
   git tag v<X.Y.Z> && git push origin main v<X.Y.Z>
   ```
6. **Publish the GitHub Release** with the notes file as its body, so people watching the repo are notified:
   ```
   gh release create v<X.Y.Z> --title v<X.Y.Z> --notes-file versions/<X.Y.Z>.md
   ```
   Add `--prerelease` for `-rc.N` versions.

After step 5 the notes file is frozen. A mistake in it is corrected in the next version's notes.
