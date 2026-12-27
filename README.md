# upgrade-impact

Which breaking changes in an npm release affect your TypeScript project? This Codex skill pairs release-note excerpts with TypeScript compiler references, file locations and suggested verification steps.

## Try the sample

Use Node.js 22 or 24 with npm. From this repository run

```sh
npm ci --ignore-scripts
node scripts/impact.js examples/client/tsconfig.json examples/changes.json examples/notes.md
```

The fictional demo-sdk upgrade changes three exports. The client includes aliases, a barrel module and a local function also called send.

| Export | Result | Evidence |
| --- | --- | --- |
| send | Confirmed reference to removed API | Four calls, including the renamed call in [consumer.ts](examples/client/consumer.ts#L2) |
| read | Review | [behavior.ts](examples/client/behavior.ts#L2) calls an API that now returns a Promise |
| erase | No usage found | No matching symbol in this project |

[Full JSON report](examples/report.json) · [Release notes](examples/notes.md) · [Change list](examples/changes.json)

## Install for Codex

Clone into your personal skills directory. Run npm ci in the clone and start a fresh session.

```sh
git clone https://github.com/Quasarier/upgrade-impact.git ~/.agents/skills/upgrade-impact
cd ~/.agents/skills/upgrade-impact
npm ci --ignore-scripts
```

Try “Use $upgrade-impact to review demo-sdk 1.0.0 to 2.0.0 against examples/client/tsconfig.json and examples/notes.md. Show confirmed references, uncertain cases and what to test.”

## Check a project

Use a checkout with its current dependencies installed. Give the agent the package name, current and target versions, release notes and tsconfig. The agent interprets the notes and prepares the change list. The CLI accepts three paths in order, for the TypeScript config, change list and notes.

Each change requires a named export, an exact excerpt, a verification step and a kind. Use removed for unconditional removals and review for other changes. The helper checks that excerpts occur in the notes. The caller verifies versions and the meaning and completeness of the list.

- Confirmed means the compiler found a reference to a listed removal. Inspect the use field to distinguish imports, re-exports and calls.
- Review means a referenced API needs a compatibility check.
- Uncertain flags unresolved access or compiler diagnostics. Inspect the top-level uncertain and diagnostics lists even when some references are confirmed.
- No usage found covers only this program. Run separately for each relevant tsconfig.

The scanner uses TypeScript 5.9.3 and exact module specifiers. It skips declaration files and external libraries as usage sites. Use separate checks for package subpaths, runtime loading, wrappers, shared symbols exported under several names and generated code. It does not install the target version, execute application code or prove a successful build. Exit 0 means a report was produced. Invalid inputs exit 1.

## Tests

Run `npm test`. Three synthetic projects use a local declaration fixture. The client exercises static references, lazy exercises computed keys and dynamic loading, and unrelated checks for false matches. GitHub Actions runs the suite on Node.js 22 and 24.

MIT licensed.
