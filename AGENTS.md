# Agent Guide

Guidance for AI coding agents (and human contributors) working in this repo.

## Setting up a new workspace

When starting work in a fresh checkout or worktree, always run:

```bash
npm ci
```

Use `npm ci` rather than `npm install` for a new workspace — it installs exactly
what's in `package-lock.json` and is faster/more reproducible. Only fall back
to `npm install` if you are intentionally changing dependencies.

This repo targets the Node.js version pinned in [`.nvmrc`](/.nvmrc) (`lts`). If
you use `nvm`, run `nvm use` before installing.

## Always use the npm scripts in package.json

This repo defines scripts in [package.json](/package.json) for formatting,
linting, type-checking, and building. **Always use these scripts instead of
invoking the underlying tools (`prettier`, `eslint`, `tsc`, `vite`) directly**,
so agents and contributors get consistent flags/config every time.

| Task          | Command                  | Notes                                        |
| ------------- | ------------------------ | -------------------------------------------- |
| Format code   | `npm run format`         | Runs `prettier --write .`                    |
| Lint          | `npm run lint`           | Runs `eslint` over `src/**/*.{ts,js,svelte}` |
| Type-check    | `npm run typecheck:node` | Runs `tsc -p tsconfig.node.json`             |
| Build         | `npm run build`          | Runs `typecheck:node` then `vite build`      |
| Dev server    | `npm run dev`            | Starts Vite dev server                       |
| Preview build | `npm run preview`        | Serves the production build locally          |

ESLint parses TypeScript with Babel. Its JavaScript-only `no-undef` and
`no-unused-vars` rules are disabled for TypeScript and Svelte because they
misidentify type syntax; use the type-check scripts as well as lint.

Before finishing a change, run the smallest combination of these that covers
what you touched (e.g. `npm run lint` and `npm run typecheck:node` for a
TypeScript change), and prefer `npm run build` when you want to validate the
full pipeline since it includes the type-check step.

Do not add new ad-hoc lint/format/build tooling or invent bespoke commands —
if a task isn't covered by an existing script, prefer extending
[package.json](/package.json) scripts over one-off shell invocations.

## Ticketing system

Work is tracked as markdown files in the [tickets/](/tickets) folder. The
folder a ticket lives in _is_ its status:

| Folder                                       | Meaning                                  |
| -------------------------------------------- | ---------------------------------------- |
| [tickets/pending/](/tickets/pending)         | Accepted/queued, not started             |
| [tickets/in-progress/](/tickets/in-progress) | Currently being worked on                |
| [tickets/completed/](/tickets/completed)     | Done and verified                        |
| [tickets/rejected/](/tickets/rejected)       | Won't do (duplicate, obsolete, declined) |

### Creating a ticket

1. Copy [tickets/TEMPLATE.md](/tickets/TEMPLATE.md) into `tickets/pending/`.
2. Name it `NNN-short-kebab-case-title.md`, e.g.
   `001-implement-asteroid-view.md`. `NNN` is a zero-padded, sequential ID.
   Use the next number after the highest ID across **all** status folders;
   IDs are never reused or changed, even when a ticket moves.
3. Fill in the title, summary, and acceptance criteria.

### Working a ticket

- Move the file between status folders with `git mv` so history is preserved
  (e.g. `git mv tickets/pending/001-x.md tickets/in-progress/001-x.md`).
- Start: move to `in-progress/` before beginning work.
- Finish: tick the acceptance criteria, add a short note under **Outcome**
  (what changed, key files, anything deferred), then move to `completed/`.
  Run the relevant npm scripts (see above) first.
- Reject: add a reason under **Outcome**, then move to `rejected/`.
- Keep the `Status` line in the ticket in sync with its folder.
- Reference ticket IDs (e.g. `001`) in related commit messages.
- Keep tickets small and focused; split large work into multiple tickets and
  link them under **Related**.

## Other scripts

- `npm run auto-generate-planetoids` / `npm run auto-generate-gas-giants` /
  `npm run auto-generate-stars` —
  Playwright-driven batch generation scripts (see [README.md](/README.md) for
  usage and options).
- `npm run updates` / `npm run upgrade` — check/apply dependency updates via
  `npm-check-updates`. Only run these when explicitly asked to update
  dependencies.
