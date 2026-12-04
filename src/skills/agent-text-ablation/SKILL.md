---
name: agent-text-ablation
description: "Use when pruning agent docs: prove text earns context."
version: 1.0.0
author: Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [agents-md, skills, ablation, context-window, evals, lints, pruning]
    category: software-development
---

# Agent text ablation

## When to use

A repo carries agent-facing prose that nobody has measured: `AGENTS.md`, `CLAUDE.md`, Cursor
rules, `SKILL.md` files, architecture/spec markdown. The goal is to replace as much prose as
possible with executable enforcement (types, lints, tests, CI), then prove empirically which
remaining text actually changes model behavior. Cut everything that does not.

The output is not an essay about docs hygiene. It is: green checks, deleted prose, a blinded
scorecard, and a pre-registered prune decision.

## Doctrine

- Every instruction is a claim about behavior. If a machine can check it, put it in a machine.
- Prose that restates code drifts the moment the code changes. Delete it; point at the symbol.
- Keep text only where judgment is irreducible, and keep those lines short.
- "It feels helpful" is not evidence. Run the ablation before keeping a skill or rule.

## Phase 1: Inventory and classify

1. Enumerate every agent-facing file: docs, rules, skills, prompt fragments.
   ```bash
   find . -name AGENTS.md -o -name CLAUDE.md -o -name SKILL.md -o -name '*.mdc' \
     -o -name '*.cursorrules' | grep -v node_modules | sort
   ```
2. Record per file: path, bytes, last modified, and whether an agent can even reach it
   (system prompt, always-on rule, or on-demand skill).
3. Split each file into individual claims. Classify every claim as:
   - **Restates code/types** -> delete now, no eval needed.
   - **Mechanically enforceable** -> convert to a lint, type, test, or CI gate; delete after green.
   - **Irreducible judgment** -> candidate to keep, max a few lines, subject to the ablation.
4. Write the inventory to `docs/agent-text/inventory.md` with a table: claim | class | destination.
   Never classify from memory; quote the line.

## Phase 2: Prune and enforce

Order matters: enforce first, delete second, so the check is watching before the prose is gone.

- Turn constants into shared imports or a parity test (e.g. Blender values vs game config).
- Turn file-layout rules into a glob test; forbidden paths into a lint; required headers into a schema.
- Turn "always run X" into a script plus a CI step.
- Turn style rules into a committed lint config, not a paragraph.
- Delete restatements of function names, flags, defaults, and directory trees.
- Shrink root instructions to only what no check can catch: intent, ordering constraints,
  irreversible-action warnings, and where the non-obvious things live.

Keep a deletion log (`docs/agent-text/deletions.md`): file, byte count removed, what replaced it.
That log is the audit trail, not more agent context.

## Phase 3: Blinded ablation eval

Do not skip this and do not fake it. The eval decides what text survives.

### 3.1 Pick tasks and rubric

- Choose 1-2 representative real tasks from this repo, not toy prompts.
- Write an objective rubric (points per requirement, plus stress tests).
- Name the built artifacts the judge will inspect.

### 3.2 Pre-register the prune rule

Write it down before any run, e.g. "Keep the larger text set only if its median beats the
smaller set by >= 2 points; otherwise delete the larger set." Commit the rule and the rubric to
the eval directory. No post-hoc rule changes.

### 3.3 Conditions

- **A**: full current instructions + skills.
- **B**: domain-only instructions (root trimmed to the task domain, no unrelated skills).
- **C**: minimal root instructions only, zero skills or extra docs.

Three fresh isolated replicates per condition (9 runs minimum), each on a clean commit that
differs ONLY in the text under test. Same model, same temperature, same task prompt, same tools.

### 3.4 Isolation recipe (learned the hard way)

- One git worktree per replicate: `git worktree add ../ablation/<cond>-<n> <base-sha>`.
- Copy in the condition's text files, then commit them so the starting SHA is reproducible.
- Set a per-run HOME/TMP so agent caches and credentials do not bleed across runs.
- Never point a run at the live working tree or a sandbox without `.git`. If a sandbox cannot
  be deleted on Windows, the agent falls back to the parent checkout and writes into it. That
  contaminated a baseline once and invalidated an entire matrix. Delete failures loudly and
  rerun; check `git status` in the parent after every replicate.
- Verify each replicate's diff touches only expected files before grading.

### 3.5 Leak audit

After each run, parse the transcript for files actually opened (`read_file`, editor, shell `cat`),
not just files present in the system prompt. A doc that was never opened cannot have helped, even
if it scored well. Record opened-vs-available per condition.

### 3.6 Blind and grade

- Strip branch names, SHAs, commit messages, and condition labels from diffs and artifacts.
- Grade with a separate judge model plus automated probe tests.
- Judge sees only the rubric, the task prompt, and the blinded diff/artifact.
- Score each replicate; report median per condition, not just the mean.
- If a condition wins only on style and not on rubric points, it did not win.

## Phase 4: Report and decide

Write `docs/agent-text/scorecard.md`:

- Per-condition table: median score, per-rubric breakdown, failures.
- Files never opened in any condition.
- Where extra text helped, where it hurt, where it was inert.
- The pre-registered decision and what was deleted as a result.
- Any recurring failure mode, now encoded as a test or lint, not new prose.

Then apply the decision: delete every text set that failed the rule. Do not keep it "for safety".

## Minimum done definition

- [ ] Inventory with per-claim classification committed.
- [ ] Enforceable rules live in CI/lints/tests and pass.
- [ ] Dead prose deleted, deletion log written.
- [ ] Pre-registration committed before runs.
- [ ] 3 replicates per condition, isolated, clean commits differing only in text.
- [ ] Leak audit done from transcripts.
- [ ] Blinded judge + probes; medians reported.
- [ ] Pre-registered prune rule applied; failures deleted.

## Pitfalls

- Running the eval in the repo under test invalidates the baseline. Always isolate.
- Grading unblinded lets condition labels leak into scores. Strip metadata first.
- Counting "files in prompt" as "files used" overstates the text's value. Audit opens.
- Treating one lucky run as signal. Use 3 replicates and medians.
- Converting a rule into a test but leaving the prose in place. Delete the prose the test replaces.
- Adding new prose to explain the eval. The scorecard is evidence; keep it out of agent context.
