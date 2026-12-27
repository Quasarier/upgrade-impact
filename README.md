# upgrade-impact

[![Tests](https://github.com/Quasarier/upgrade-impact/actions/workflows/test.yml/badge.svg)](https://github.com/Quasarier/upgrade-impact/actions/workflows/test.yml)
![Agent Skills](https://img.shields.io/badge/Agent_Skills-SKILL.md-275D51)
![Codex](https://img.shields.io/badge/Codex-demo_passed-267054)
![Copilot](https://img.shields.io/badge/Copilot_CLI-demo_passed-267054)
![OpenCode](https://img.shields.io/badge/OpenCode-demo_passed-267054)
![MIT](https://img.shields.io/badge/license-MIT-5A4678)

Assess npm breaking changes in a TypeScript project. Trace removed or changed APIs from release notes to imports and call sites, including aliases and re-exports. [View upgrade-impact on skills.sh](https://skills.sh/quasarier/agent-skills/upgrade-impact)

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
| send | Confirmed reference to removed API | Four calls, including the renamed `post` call in [consumer.ts](examples/client/consumer.ts#L2) |
| read | Review | [behavior.ts](examples/client/behavior.ts#L2) calls an API that now returns a Promise |
| erase | No usage found | No matching symbol in this project |

[Full JSON report](examples/report.json) · [Release notes](examples/notes.md) · [Change list](examples/changes.json)

## Install

Run this from a project root with Git, Node.js 22+ and npm. It copies this skill into the project. Remove agent names you do not use. Review existing same-name folders before updating.

```sh
npx --yes skills@1.12.2 add Quasarier/agent-skills --skill upgrade-impact --agent codex claude-code github-copilot opencode --copy -y
```

For manual installation, copy the whole skill folder into the parent directory below. Start a new session in the project.

| Agent | Project directory | How to use |
| --- | --- | --- |
| Codex | `.agents/skills/` | Type `$` and choose the skill. |
| Claude Code | `.claude/skills/` | Enter `/upgrade-impact` followed by the task. |
| GitHub Copilot CLI | `.agents/skills/` | Check `copilot skill list` and request the skill by name. |
| OpenCode | `.agents/skills/` | Ask the agent to load the skill by name. |

For the upgrade scanner, run `npm ci --ignore-scripts` inside its installed folder once. The agent instructions include this step.

## Demo

From the skill directory, ask “Trace the removed demo-sdk export through the sample client.”

**Sample result** · Four calls reference send, including a renamed call.

[View all six skills and compatibility details](https://github.com/Quasarier/agent-skills#compatibility)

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
