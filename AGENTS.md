# Agent rules

Rules for AI coding agents and other automated tools working in this repository. The human who runs the agent is responsible for everything it produces, and must review it before it reaches the repository.

## Commits

- Only commit when the human asked you to in the current session.
- Follow the [commit convention](.github/COMMIT_CONVENTION.md): `type(scope): subject`, with `type` one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `types`, `revert`. The `commit-msg` hook runs commitlint.
- Never bypass hooks (`--no-verify`, `HUSKY=0`). If a hook fails, fix the cause or stop and report it.
- Never add a `Signed-off-by` trailer. Only humans can sign off.
- Credit yourself with a `Co-authored-by` trailer (see [Marking AI assistance](#marking-ai-assistance)).

## Branches and pushes

- Never push to `main`, release branches, or tags, and never create or push tags.
- Work on a feature branch. If you are on `main`, create a branch before committing.
- Only push when the human asked you to in the current session.
- Never force push unless the human asked for it. When they do, use `--force-with-lease`.
- Do not rewrite commits that are already pushed (amend, rebase, squash) unless asked.

## Pull requests, issues, and comments

- Do not open pull requests or issues, post comments, or reply to reviews unless the human asked you to and has reviewed the text.
- Pull requests are squash merged and the PR title becomes the commit subject on `main`, so the title must follow the commit convention.
- Fill in every section of the [pull request template](.github/pull_request_template.md), and keep each one short.
- Do not take on issues labeled `good first issue`. They are meant for new human contributors.

## Marking AI assistance

Always disclose AI involvement. Never hide or understate it.

Commits: add one `Co-authored-by` trailer per model, using the identity your tool provides. Keep the trailer if your tool adds it automatically. The squash merge carries it to `main`.

```
fix(Guild): handle missing channels in fetch

Co-authored-by: Claude Opus 5.5 <noreply@anthropic.com>
```

Pull requests: fill in the AI disclosure section of the template with your tool and exact model, and what you were used for. Never remove that section.

Issues, comments, and review replies: end with a line naming the tool and the model:

```
[🤖] Claude Code using Opus 5.5
```

A commit may omit the trailer only when the AI's part was extremely trivial, such as autocomplete or a typo fix. Pull requests, issues, comments, and review replies written with AI help always carry the disclosure.

## Verification

- Run `pnpm run lint` and `pnpm run test` (or the affected package's scripts) before asking for a commit, and report failures instead of hiding them.
- Do not delete or weaken existing tests to make them pass.
- Treat your analysis of the code as a hypothesis. Check claims against the source before stating them in commits, PRs, or comments.
