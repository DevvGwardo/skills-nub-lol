---
name: gemini-local-fs
description: Autonomous Codex/Claude-Code-grade local agent bridge for Gemini (no API key required) with isolated worker tabs, Windows QuickEdit anti-freeze, process-tree timeout kills, atomic multi-file batch_edit, visual screenshot uploads (browser_check/attach_image), persistent stdio MCP sessions, AGENTS.md/GEMINI.md repo memory, git worktree isolation, auto-verify test loops, background dev servers, and checkpoints/rollback. Use whenever the user asks Gemini, Hermes Agent, Google Antigravity, or any desktop agent to inspect, code, refactor, test, build, red-team, verify UI visually, or work in isolated git branches on local PC or Mac repositories.
---
# gemini-local-fs

## Summary

This skill turns your signed-in Gemini desktop/PWA window (via Chrome DevTools Protocol on `127.0.0.1:9222`, no `GEMINI_API_KEY` required) into an autonomous Codex / Claude-Code-style local agent. In v6.2, programmatic `--prompt` calls run in isolated CDP tabs (no collision with `--watch`, enabling parallel workers), Windows QuickEdit freezing is disabled automatically in every mode, command timeouts kill full process trees, `batch_edit` applies multi-file refactors atomically, `browser_check`/`attach_image` upload real screenshots into Gemini's composer, and MCP servers run persistently without cold starts. v6.2 also fixes `mcp_call` tool-name parsing, path-less `grep`/`glob`/`list_dir` calls, repeated identical calls across turns, and stale-tab reattachment in `--watch`.

## When to Use

- The user prompts Gemini directly to find, inspect, code, refactor, test, build, visually verify localhost UI, or red-team local repositories on their PC or Mac.
- Hermes Agent, Google Antigravity, or another desktop agent delegates parallel or isolated coding/audit tasks via `gemini-codex`.
- The user wants Gemini to invoke persistent local MCP tools configured in `mcp_servers.json`.

## Calling from Hermes Agent, Antigravity, or Any Desktop Agent

Each `--prompt` run automatically opens its own isolated Gemini tab (leaving your interactive `--watch` chat untouched) and closes it when done:

```bash
gemini-codex \
  --auto-launch-cdp \
  --model Neon \
  --root "C:/Users/torre/projects/my-repo" \
  --worktree codex/fix-auth \
  --verify-cmd "npm test" \
  --json \
  --prompt "Fix the failing auth middleware test and ensure all tests pass."
```

Pass `--keep-tab` if you want the worker tab left open for inspection after `--prompt` finishes.

## Protocol for Prompting Inside Gemini

Emit a single fenced `local-fs-call` block containing one JSON object or a JSON array of calls. Do not mix a final answer with a pending `local-fs-call` block; wait for the automatic `local-fs-result` reply, then continue until complete.

### Supported Operations

Read, discovery, and repo context:

- `repo_context`: Load `AGENTS.md` / `GEMINI.md` / `CLAUDE.md` plus current `git` branch and status.
- `list_dir`: List directory entries. Fields: `path`, `max_depth` (1-3), `max_entries` (default `80`).
- `glob`: Case-insensitive folder + file search. Fields: `path` (optional; defaults to the first allowed root), `pattern`, `max_results`.
- `grep`: Search file contents (literal or regex). Fields: `path` (optional), `query`, `is_regex`, `glob`, `max_results`.
- `read_file`: Read numbered lines (spills huge files to `.local-fs-state/outputs/`). Fields: `path`, `start_line`, `end_line`.
- `stat`: File or folder metadata. Fields: `path`.

Coding, atomic multi-file editing, and shell (automatic in default `--mode codex`):

- `batch_edit`: Atomic multi-file edit; pre-validates every `old_text` match before writing a single byte. Fields: `edits` (list of `{"path", "old_text", "new_text", "replace_all"}`).
- `edit_file`: Single-file exact-match edit returning unified diff. Fields: `path`, `old_text`, `new_text`, `replace_all`.
- `write_file`: Create or overwrite a file. Fields: `path`, `content`.
- `mkdir`: Create a directory. Fields: `path`.
- `move_file`: Move or rename inside allowed roots. Fields: `src`, `dst`.
- `delete_file`: Move file to `.local-fs-trash` (or `"permanent": true`). Fields: `path`.
- `run_command`: Run a shell command with full process-tree kill on timeout. Fields: `cmd`, `cwd`, `timeout` (default `60`, max `300`).

Background processes, visual browser checks, checkpoints, and persistent MCP:

- `start_process` / `read_process` / `stop_process`: Manage background dev servers and tail logs cleanly.
- `browser_check`: Open a localhost URL via Playwright, capture HTTP status, title, console/page errors, and when `"screenshot": true`, automatically attach the PNG to Gemini's composer so Gemini can see it. Fields: `url`, `wait_ms` (default `1500`), `screenshot` (bool).
- `attach_image`: Attach any local `.png`, `.jpg`, or `.webp` image inside allowed roots directly to Gemini's composer so Gemini can inspect it visually. Fields: `path`.
- `checkpoint` / `rollback`: Create named snapshots and restore them cleanly.
- `session_summary`: Compact ledger of ops, active processes, and checkpoints.
- `mcp_list_tools` / `mcp_call`: Query and call persistent stdio MCP servers from `%USERPROFILE%\.gemini-local-fs\mcp_servers.json`.

## Gotchas

- **Prefer `batch_edit` for multi-file refactors**: It validates every file before touching disk so a typo on file #3 never leaves files #1 and #2 half-edited.
- **Visual UI debugging**: Start your dev server with `start_process`, run `browser_check` with `"screenshot": true` to see the rendered page and console errors, then clean up with `stop_process`.
- **Recursion guard**: Child processes set `GEMINI_LOCAL_FS_ACTIVE=1` and refuse nested bridge calls.
- **`mcp_call` shape**: Use `{"op":"mcp_call","server":"NAME","tool":"TOOL","arguments":{...}}` (v6.2 preserves the top-level `tool` name; older builds silently dropped it).
- **Local batch execution**: `--exec-json` accepts either one call object or a JSON array of calls; each call is executed in order.
