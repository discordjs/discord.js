# Agent rules

Rules for AI coding agents and other automated tools working in this repository. The human who runs the agent is responsible for everything it produces, and must review it before it reaches the repository.

## Commits

- Only commit when the human asked you to in the current session.
- Follow the [commit convention](.github/COMMIT_CONVENTION.md): `type(scope): subject`, with `type` one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `types`, `revert`. The `commit-msg` hook runs commitlint.
- Never bypass hooks (`--no-verify`, `HUSKY=0`). If a hook fails, fix the cause or stop and report it.
- Never add a `Signed-off-by` trailer. Only humans can sign off.
- Never add yourself as a `Co-authored-by` trailer. Use `Assisted-by` instead (see [Marking AI assistance](#marking-ai-assistance)). commitlint rejects agent `Co-authored-by` and `Signed-off-by` trailers.

## Branches and pushes

- Never push to `main`, release branches, or tags, and never create or push tags.
- Work on a feature branch. If you are on `main`, create a branch before committing.
- Only push when the human asked you to in the current session.
- Never force push unless the human asked for it. When they do, use `--force-with-lease`.
- Do not rewrite commits that are already pushed (amend, rebase, squash) unless asked.

## Pull requests, issues, and comments

- Do not open pull requests or issues, post comments, or reply to reviews unless the human asked you to and has reviewed the text.
- Pull requests are squash merged and the PR title becomes the commit subject on `main`, so the title must follow the commit convention.
- Do not take on issues labeled `good first issue`. They are meant for new human contributors.

## Marking AI assistance

Disclose AI assistance in two places, so it stays visible both on the PR and on `main` after the squash merge.

Commits: add one `Assisted-by` trailer per tool, naming the tool and the model:

```
fix(Guild): handle missing channels in fetch

Assisted-by: Claude Code (claude-opus-5-5)
```

Pull request, issue, and comment text: end with a line naming the tool and the model:

```
[🤖] Claude Code using Opus 5.5
```

A commit may omit `Assisted-by` only when the AI's part was extremely trivial, such as autocomplete or a typo fix. Pull requests, issues, comments, and review replies written with AI help always carry the marker.

## Verification

- Run `pnpm run lint` and `pnpm run test` (or the affected package's scripts) before asking for a commit, and report failures instead of hiding them.
- Do not delete or weaken existing tests to make them pass.
- Treat your analysis of the code as a hypothesis. Check claims against the source before stating them in commits, PRs, or comments.
