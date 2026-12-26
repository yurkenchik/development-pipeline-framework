# Pipeline CI — setup (GitHub)

Git hooks give feedback; this CI job is the authority (FW-DEC-39). v1 supports GitHub only (OP-C6).

## 1. Pin the framework

`pipeline setup <framework repository> <version|latest>` does all of this section. By hand, in `pipeline.profile` §1:

| Input | Value |
|-------|-------|
| Framework ref | `https://github.com/<org>/development-pipeline-framework` @ `v1.2.0` |

Use a release tag or a commit SHA. A branch name fails the `Framework ref` check. The project also commits the shim `.pipeline/bin/pipeline` and `.pipeline/framework.lock` (the exact commit); the workflow fetches the framework through them, so CI runs exactly what the lock says. If the framework repo is private, add this step before the fetch step:

```yaml
- run: git config --global url."https://x-access-token:${{ secrets.FRAMEWORK_TOKEN }}@github.com/".insteadOf "https://github.com/"
```

## 2. Add the workflow

Copy `ci/github/pipeline.yml` to `.github/workflows/pipeline.yml`. Then:
- add your host tool setup step (Java, `npm ci`, …), so the slice and full-suite commands can run;
- keep `fetch-depth: 0`, because the history checks need every commit since the base.

The framework is cached per locked commit (`~/.cache/pipeline-framework`), so it's downloaded once per version.

## 3. Turn on branch protection

For both `main` and `development`, in Settings → Branches (or Rulesets):

| Setting | Value |
|---------|-------|
| Require a pull request before merging | on |
| Require status checks to pass | on, with check **`pipeline`** |
| Require branches to be up to date | on |
| Require review from Code Owners | on |
| Allow force pushes / deletions | off |
| Do not allow bypassing the above | on (admins included) |

## 4. CODEOWNERS

Add the following to `.github/CODEOWNERS` (OP-C1, FW-DEC-39):

```
pipeline.profile           @<owner>
.pipeline/attestations/    @<owner>
.github/workflows/         @<owner>
.pipeline/bin/             @<owner>
.pipeline/framework.lock   @<owner>
.githooks/                 @<owner>
```

A change to the profile, the workflow or a human record then needs the owner's review, so a branch can't loosen its own checks.

## 5. Local hooks (optional)

Each developer runs `.pipeline/bin/pipeline githooks install` once per clone. The hooks themselves are committed in `.githooks/`; this only points git at them. They give the same checks before commit and push. `--no-verify` skips them, but CI does not.

## Upgrading the framework

On a clean `infra/` branch: `.pipeline/bin/pipeline upgrade <version|latest>`, read the notes it prints, commit (add `Breaking-Changes: …` when a major is crossed), open a PR. CI accepts the branch without a pipeline run as long as it changes only the framework wiring.

## What a failed run shows

- One annotation per failed check on the PR.
- A job summary with a table of every check and the full report of each failed gate.
- A "For the reviewer" section listing approvals, escalations, trade-offs and attestations.
- A warning (never a failure) when a newer framework release is out, with what changed.
- Exit code 2 means the engine could not judge, for example because of a broken profile. That is a failure, never a pass.
