# T3 Code — projects and their management (state as of 30 December 2026)

> **Method and reliability note (read first).**
> - Primary source: a shallow clone of `github.com/pingdotgg/t3code` at commit `f8510c3` (30 Dec 2026, PR #69320). I read the official user docs (`docs/user/*.md`), the contracts package (`packages/contracts/src`) and UI strings in `apps/web/src`. Everything cited to a `github.com/pingdotgg/t3code/blob/main/...` URL was read directly and is **confirmed**.
> - GitHub release notes, discussions and PR pages were read through a fetch tool that returns a model-written summary. Quotes from those pages are as relayed by that tool: treat them as **close paraphrases** unless re-checked. Vote counts are as displayed on 30 Dec 2026.
> - Versions: stable is **v0.1.18** (`apps/desktop/package.json`), nightly is `v0.1.19-nightly.20261230.*`. First stable "V2" was **v0.1.0 on 15 Oct 2026**.
> - Not reachable from this session (network allow-list): Reddit, Hacker News (hn.algolia.com), X/Twitter, YouTube, mintlify.com, continuumcode.ai, flaviocopes.com, betterstack, openclawdatabase.com. Anything from those is only a search-engine snippet and is flagged **unverified**.

---

## 1. What is a "project" in T3 Code, and how is it added?

### Takeaway
A project is **one folder on one machine ("environment")** — it does not have to be a Git repository, and since Nov 2026 one project can **span several repositories** (auto-discovered sub-repos, externally added folders, submodules). Projects are added by folder picker, drag-and-drop of folders, Git URL/host clone, "New project" (git init), the CLI, `.code-workspace` import, or by importing existing Claude Code/Codex/Pi sessions; a thread can also live with **no project** in a scratch folder and be promoted later.

### Cited Findings
**Data model (confirmed in source)**
- The project record (`OrchestrationProjectShell`) holds: `id`, `title`, `hasCustomTitle`, `workspaceRoot` (the folder), optional `repositoryIdentity`, `defaultModelSelection`, `defaultThreadEnvMode` (`local` | `worktree`), `autoPull`, `faviconPath`, `projectIcon`, `scripts[]`, `trackedFolders[]`, `pinnedAt`, `archivedAt`, `createdAt`, `updatedAt`. — [orchestrationProject.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/orchestrationProject.ts)
- Code comment: `trackedFolders` "Absent from older servers; that means a single-folder project"; "Pinned projects lead project pickers; archived ones leave them." — [orchestrationProject.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/orchestrationProject.ts)
- A tracked folder = `{ path (absolute, meaningful only on the project's own environment), name, discovered? }`; max **128** tracked folders per project. — [project.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/project.ts)
- Project icon can be a Lucide icon + one of 18 colours, an emoji, or a monogram; or an image file from the repo (`iconPath` in `t3.json`, otherwise auto-detected favicon). — [project.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/project.ts), [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md)
- Repository identity (`canonicalKey`, provider, owner, name, `origin` for forks) is what lets the same repo on several machines be grouped as one logical project. — [environment.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/environment.ts)

**Multi-repo projects (confirmed in docs)**
- "A single T3 Code project can span multiple Git repositories so one thread can read and edit all of them." Supported shapes: a plain folder containing several repos (e.g. `shop/api` + `shop/web`); a repo paired with external sibling repos anywhere on disk; a repo with submodules. "The project folder itself does not need to be a Git repository." — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)
- Auto-discovery: every Git repo inside the project folder "one level down, plus one level deeper inside non-repo folders (such as `src/` or `packages/`)"; clones/deletions update automatically; worktrees of other repos are ignored. Visible in **Settings → Projects → Repositories**. — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)
- External folders: **Add folder** in Settings → Projects → Repositories (web/desktop), import entries from a **`.code-workspace`** file (web/desktop/mobile), or `t3 project add <path> --track <folder>`. "Added folders are per machine (up to 128 folders per project); removing one never deletes files." — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)
- Exclude a repo with `"ignoreRepositories": ["vendor/big"]` in the project folder's `t3.json` (applies on every machine). — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)
- Limits: "Git actions run one repository at a time; only the project folder's `t3.json` is read; the Diff pane repository picker and plain-folder base branch field are web/desktop only." — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)

**Ways to add a project (confirmed in docs/source)**
- "Choose **Add Project** to select a host or paste a Git URL. **New project** initializes a repository under `~/.t3/projects`. For a local repo without a remote, **Git actions → Publish Repository** adds `origin` and pushes your commits." — [source-control.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md)
- Drag-and-drop: "drag folders from your file manager onto the desktop sidebar"; CLI: `t3 app` / `t3 app ../my-project` opens a folder in the running desktop app; `t3 [path]` starts a server in a project directory. — [install.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md), [cli.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/cli.md)
- UI strings confirm the drop zone and its limits: "Drop folders to add projects", "Only folders can be added as projects", "Dropping folders needs the desktop app", "Browsers do not share folder paths. Use Add project to choose a folder." — [apps/web/src/components/sidebar](https://github.com/pingdotgg/t3code/tree/main/apps/web/src/components/sidebar)
- Clone destination default: `<addProjectBaseDirectory>/<host>/<owner>/<repo>` "like ghq" (server setting `addProjectBaseDirectory`, shown in UI as "Add project starts in"). — [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts)
- Remote/SSH: a project always lives on an environment. Environments are added via T3 Connect (account + Cloudflare tunnel), LAN pairing link/QR, Tailscale HTTPS, or **desktop-managed SSH** (Settings → Environments → Add environment → SSH); WSL distros can host projects on Windows. — [remote-access.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md), [install.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md)
- Add an existing project to another machine: dialog "Clone to machine" with clone protocol choice, target folder on the other machine, and a searchable picker to copy selected **ignored files** (with an "Over 1 MB" marker). — [AddProjectToMachineDialog.tsx](https://github.com/pingdotgg/t3code/blob/main/apps/web/src/components/AddProjectToMachineDialog.tsx)
- Import: **Settings → Projects → Import projects and their threads** (or the Welcome page) imports Claude Code, Codex and Pi sessions active in the last 30 days; "For your home, Downloads or temp directory, add the folder as a project first." — [install.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md)

**No-project threads (confirmed in docs)**
- "Pick **No project** (`mod+alt+n` on web or desktop). **Turn into project** keeps the scratch folder in place." Scratch folders live under `~/.t3/scratch`; deleting the thread leaves its folder; Git can be initialised afterwards via Git actions → Initialize Git. — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)

**Rename / pin / archive / delete (confirmed in docs + UI strings)**
- "In **Settings → Projects** pin, archive or restore a project (under **Organize** on mobile). Connect every machine with that project first. Archiving keeps threads, files and settings." — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md)
- Settings strings: "Choose a project to manage its name, icon, checkouts and actions."; "Pinned projects come first in project pickers."; "Hides the project from project pickers. Threads and files are kept."; Danger zone "Remove project" / "Remove this project everywhere" / "Remove checkout" — "Deletes the project entry and its threads. Files on disk are not touched." — [ProjectSettingsPanel.tsx](https://github.com/pingdotgg/t3code/blob/main/apps/web/src/components/settings/ProjectSettingsPanel.tsx)
- Missing folder repair: "restore it and choose **Check again**, **Choose folder** for a worktree, or **Continue without project** for an empty folder. **Change project folder** affects every thread using that project folder." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)

**History**
- Multi-repo was the single most-upvoted idea (Discussion #7041, opened 27 Mar 2026, 177 upvotes, 79 comments). Maintainer t3dotgg replied "on it" on 31 Oct 2026 (31 votes); users report it shipped in nightly `v0.1.12-nightly.20261121.5038` and in stable **v0.1.13** (26 Nov 2026) via PR #35925 — user claims, consistent with v0.1.13 release notes listing "Multi-repo projects" fixes. — [Discussion #7041](https://github.com/pingdotgg/t3code/discussions/7041), [Release v0.1.13](https://github.com/pingdotgg/t3code/releases/tag/v0.1.13)

### Inferences
- T3 Code's "project" is fundamentally **a root folder + a set of tracked folders/repos + per-project defaults**, scoped to one machine. Cross-machine "sameness" is derived (repository identity), not stored as a first-class shared object.
- There is **no level above a project** (no workspace/space/folder of projects) in the shipped product — this is the largest open demand (see §7).
- The model evolved from "project = git repo" (early 2026) to "project = folder that may contain 0..n repos" (Nov 2026): the same distinction the other app wants to make from day one.

### Gaps
- Exact merge dates of PR #35921/#35925 (multi-repo) not read; version attribution rests on user comments plus the v0.1.13 notes.
- A third-party doc mirror (mintlify, not reachable; search snippet only) says "Deleting a project requires deleting its threads first" and worktrees live under `.t3-worktrees/<thread-id>/`. This **conflicts** with the current UI string ("Deletes the project entry and its threads") and with the configurable worktree directory; it most likely describes V1 (before Oct 2026). Unverified.
- Whether "New project" lets the user choose the destination folder in stable: an open request (Discussion #14973); PR #65203 adding a "Project location" row was reported on 27 Dec 2026 but its merge status was not checked.

---

## 2. How is the sidebar organised (projects, threads, ordering, pinning, archiving, search, grouping, status)?

### Takeaway
The **default sidebar is a flat, inbox-style list of threads across all projects** (Pinned / Active / optional Working shelf / Snoozed / Settled), with a multi-project filter and Cmd/Ctrl+K search; grouping by project is an **opt-in "Boring sidebar"** mode, and user-defined **thread groups** are a Labs feature since ~Dec 2026. Thread lifecycle is four-state: active → snoozed → settled → archived, with automatic settling tied to PRs and inactivity.

### Cited Findings
**Layout and modes**
- Boring sidebar PR (t3dotgg, opened 17 Oct 2026, merged): default is "a flat inbox"; "Boring mode is the current sidebar in the new design, with folders": pinned threads on top, active threads in one folder per project, Snoozed and Settled shelves at the bottom, closed folders show a count and a dot when a hidden thread needs attention, each folder has a new-thread button and a right-click menu (New thread, Copy path, Project settings), folders are keyboard-navigable. Stated reason: "A lot of people miss the 'group sidebar by project' layout from other apps." The PR deleted the legacy sidebar. — [PR #21039](https://github.com/pingdotgg/t3code/pull/21039)
- Settings keys (confirmed): `boringSidebarEnabled` (default false), `boringSidebarMultilineRows`, `sidebarWorkingShelfEnabled` (default true), `sidebarProjectSortOrder` = `updated_at` (default) | `created_at` | `manual`, `sidebarThreadSortOrder` = `updated_at` | `created_at`, `sidebarRowLayout` (which items appear on each line of a thread row: top/title/bottom/hidden), `threadGroupsEnabled` (default false). — [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts)
- "**Settings → General → Working section** moves busy threads out of Active until they finish or need you. **Boring sidebar (group by project)** disables this and manual thread ordering." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- Nightly 29 Dec 2026: "Pinned threads can be reordered with the Boring sidebar enabled." — [Releases](https://github.com/pingdotgg/t3code/releases)
- Mobile already grouped by project before the Boring sidebar landed on web/desktop. — [PR #21039](https://github.com/pingdotgg/t3code/pull/21039)

**Grouping of the same project across machines/checkouts**
- `sidebarProjectGroupingMode` = "Group by repository" (default) | "Group by repository path" | "Keep separate", with per-project overrides (`sidebarProjectGroupingOverrides`). A project group has a shared name: "The shared name for this project group in the sidebar and thread lists." — [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts), [sidebarProjectGrouping.ts](https://github.com/pingdotgg/t3code/blob/main/apps/web/src/sidebarProjectGrouping.ts), [ProjectSettingsPanel.tsx](https://github.com/pingdotgg/t3code/blob/main/apps/web/src/components/settings/ProjectSettingsPanel.tsx)
- v0.1.0: "Forks no longer merge into their upstream repo's project group." — [Release v0.1.0](https://github.com/pingdotgg/t3code/releases/tag/v0.1.0)

**Filters and search**
- Sidebar scope menu strings: "Projects", "All projects", "Search projects", "Filter environments", "All environments", combined label "`<projects> · <environments>`". — [apps/web/src/components/sidebar](https://github.com/pingdotgg/t3code/tree/main/apps/web/src/components/sidebar)
- "Search by title, branch, PR, project or message with `Cmd/Ctrl+K` or mobile thread search. Quote an exact phrase. Missing results? On web or desktop check **Projects → All environments** beside Search." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- `@` in the composer references a thread, project path or model; `#` references a PR. — [composer.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/composer.md)

**Ordering, pinning, reordering**
- "Pin or drag threads to reorder them. On mobile use **Arrange threads**." Thread record carries `pinnedAt`, `pinOrderKey`, `activeOrderKey`. — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [orchestrationV2.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/orchestrationV2.ts)
- iPad: `Cmd+1`–`Cmd+9` open the first nine visible threads; numbers stay put while Cmd is held. — [keybindings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/keybindings.md)

**Status indicators**
- v0.1.0: sidebar "Status reflects what's running: working, waiting, limited, or failed." Accessibility labels in the folder header: ", working", ", needs you", ", failed", ", done". — [Release v0.1.0](https://github.com/pingdotgg/t3code/releases/tag/v0.1.0), [apps/web/src/components/sidebar](https://github.com/pingdotgg/t3code/tree/main/apps/web/src/components/sidebar)
- Thread record exposes `status`, `activityRunStatus` (preparing/starting/running/waiting), `pendingRuntimeRequest` (approval/question), `hasActionableProposedPlan`, `runningSubagentCount`, `usageLimitResetAt`, `lastVisitedAt` / `lastResultAt` (unread result), `lastError`. — [orchestrationV2.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/orchestrationV2.ts)

**Lifecycle: snooze / settle / archive**
- **Snooze** until a preset, custom time or indefinitely; "Work continues. Input requests, errors and messages can wake it early." Presets editable (max 8; defaults 1 h, 3 h, today 18:00, tomorrow 09:00, Monday 09:00). — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts)
- **Settle** "keeps the thread searchable. Reopen from **Settled** or send a message. Idle terminals close and settle actions can run." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- **Archive** "removes it from search and blocks messages, including scheduled tasks. Restore in **Settings → Archive**." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- Auto-settle: "By default, seven idle days or a merged or closed PR can settle a thread." Configurable 1–90 days, per project, or per thread ("Auto-settle behavior → Never"). — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts)
- Bulk: "drag from **Settle**, **Un-settle** or **Wake** across several rows"; `mod+z` undoes while the notice is visible. — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)

**Thread groups (Labs) and tags**
- "Enable **Settings → Labs → Thread groups** on each machine. From the thread menu choose **Add to group**, **Move to group** or **Remove from group** ... Use the group menu to start a thread, edit or ungroup." A group = `{id, name (≤80 chars), icon}`, "joined across environments by id". Threads also carry free-text `tags` (≤64 chars each). — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [orchestrationV2.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/orchestrationV2.ts), [threadTags.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/threadTags.ts)
- Users report thread groups landed in Labs around 8 Dec 2026 (PR #51000), referred to as v0.1.16. — [Discussion #11998](https://github.com/pingdotgg/t3code/discussions/11998), [Discussion #34694](https://github.com/pingdotgg/t3code/discussions/34694)

**Moving threads between projects**
- "Choose **Move to project…** on an idle thread. The conversation and link follow you. Files stay behind." Landed in the UI via PR #47234 (user report, 9 Dec 2026; another comment ties it to v0.1.14). — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [Discussion #23882](https://github.com/pingdotgg/t3code/discussions/23882)

**Other organisation tools**
- Side chats (`/side`, `/btw`) and subagent threads open beside their parent thread; optional pop-out windows per thread (Labs). — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- Copy reference / Copy link / Thread ID for scripts. — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)

### Inferences
- T3 Code deliberately organises by **attention state first, project second**: the project is a filter and a row label in the default view. The team re-added project folders only as an opt-in "boring" mode after user pushback.
- Project-level organisation is thin: pin, archive, sort (updated/created/manual), filter. All richer tooling (snooze, settle, groups, tags, drag-to-reorder) is on threads.
- Manual project sort order exists (`manual`) but users still ask for drag-based project order in the Boring sidebar (PR #21039 comments), so the UI for it may be limited.

### Gaps
- Date the flat "Sidebar V2" first shipped: an unverified third-party snippet says nightly, ~27 July 2026; corroborated indirectly by Discussion #6964 (12 Aug 2026) which already complains about "Sidebar V2". No official changelog entry read.
- Environment filter on desktop: Discussion #6955 (59 upvotes) says it was still missing on desktop through December comments, while the source at HEAD contains `SidebarEnvironmentFilter.tsx` and the docs mention "Projects → All environments". It probably shipped very recently (stable vs nightly not determined).
- No screenshots were inspected; exact visual layout of rows is from text only.

---

## 3. Per-project settings (defaults, scripts/actions, env, keybindings, instruction files)

### Takeaway
Settings resolve through a four-layer inheritance — **project override → environment (machine) setting → `t3.json` checked into the repo → built-in default** — and about 25 settings can be overridden per project (default model, permissions, worktree mode, branch naming, PR merge method, auto-settle, MCP servers, disabled skills, enabled providers…). Project "actions" (scripts) are first-class, shareable via `t3.json`, bindable to shortcuts and to lifecycle hooks (worktree created, thread settled).

### Cited Findings
- Inheritance: "**Inherit** falls back from project to environment, then `t3.json`, then built-in defaults. Appearance and confirmations stay on this device." Settings has a filter to select a machine or project; "**Mixed** means they disagree"; a layers icon inspects overrides. — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md), [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md)
- Project-overridable keys (`ProjectSettingsOverrides`): `worktreeCleanup`, `defaultModelSelection`, `defaultRuntimeMode` (permissions), `defaultThreadEnvMode`, `newWorktreesStartFromOrigin`, `worktreeSubmodules`, `defaultAutoPull`, `defaultProjectScripts`, `enableAgentBrowserAccess`, `enableAgentDeviceAccess`, `textGenerationModelSelection`, `threadTitleInstructions`, `sourceControlWriterModelSelection`, `reviewGuideModelSelection`, `reviewGuideInstructions`, `sourceControlWritingStyle`, `removeAgentCreditsOnMerge`, `branchNamingMode`, `branchNamePrefix`, `branchNameInstructions`, `pullRequestMergeMethod`, `sidebarAutoSettleOnMerge`, `sidebarAutoSettleAfterDays`, `sidebarAutoSettleKeepPullRequests`, `continueThreadsAfterServerUpdate`, `responseStreamingMode`, `speechProjectCustomWords`, `providerInstances` (enable/disable a provider account per project), `mcpServers` (merged per name), `disabledSkills`. — [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts)
- Project settings panel sections (UI strings): Name, Project icon, Folder, Checkouts, Repositories, Actions, Default model + Fallback model ("Used for new threads when the default model's provider is out of usage."), Default permissions, Default workspace ("Where new threads in this project start."), Worktree submodules, Automatically pull, Pull request merge method, Worktree layout approvals, Pin project, Archive, Danger/Remove project. — [ProjectSettingsPanel.tsx](https://github.com/pingdotgg/t3code/blob/main/apps/web/src/components/settings/ProjectSettingsPanel.tsx)
- Default model precedence: "A project's available default takes priority over the environment's. Without either, T3 Code tries your last selection." — [composer.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/composer.md)
- `t3.json` top-level fields: `iconPath`, `defaultThreadEnvMode`, `worktreeSubmodules` (recursive | top-level | none), `worktreeSparsePatternsPath`, `ignoreRepositories`, `worktreeLayout {create, remove}`, `scripts` (up to 50). Schema at `https://t3.codes/schema/t3.json`. — [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md)
- Project actions: fields `name`, `command`, `icon` (play/test/lint/configure/build/debug), `runOnWorktreeCreate`, `async` (start agent immediately vs wait for setup), `stopOnSettle`, `runOnSettle`, `previewUrl`, `autoOpenPreview`. "Import `t3.json` scripts or define local actions in **Settings → Projects → Actions** (run them from the thread details panel, command palette, or keybindings via `script.<id>.run`)." One `runOnWorktreeCreate` and one `runOnSettle` action per project. — [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md), [keybindings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/keybindings.md)
- Security of repo-supplied commands: `worktreeLayout` commands must be approved by the user per environment, approval is invalidated when the command string changes; "Agents can never approve commands"; setup scripts are skipped for agent-initiated worktrees below Full access. — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md), [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md)
- Per-project GitHub account: "select a `gh` account per owner in **Source control & issues → GitHub** or per repository in project **Source control**." (Requested in Discussion #35227, 12 Nov 2026, 49 upvotes.) — [source-control.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md), [Ideas list](https://github.com/pingdotgg/t3code/discussions/categories/ideas)
- MCP servers and skills: environment-wide in Settings → Tools; "For one project, ask an agent to add the server there." T3 Code's servers come "on top of the ones each agent loads from its own config, which T3 Code never edits." — [tools.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/tools.md)
- Scheduled tasks and webhook automations are configured in Settings → Scheduled tasks and can be filtered by project and environment (v0.1.0). — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md), [Release v0.1.0](https://github.com/pingdotgg/t3code/releases/tag/v0.1.0)
- Enterprise: a managed policy can lock a value "across Settings and project overrides". — [managed-policy.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/managed-policy.md)
- Providers selectable per thread/project (Dec 2026): Codex, Claude, Grok Build, Antigravity, OpenCode, Kiro, Pi, Muse Code, fx, GitHub Copilot, plus ACP registry agents. — [install.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md)

### Inferences
- **Instruction files (AGENTS.md / CLAUDE.md)**: T3 Code has no project-level "instructions" field of its own; the docs never mention managing these files. It leaves them to each provider CLI, which reads them from the workspace. T3 only adds narrow instruction fields for its own helpers (thread-title, branch-name and review-guide instructions).
- **Environment variables per project**: none found. Env is configured per server (`service.env`) or per provider instance; scripts receive `T3_*` variables only in the worktree-layout hook.
- The `t3.json`-in-repo layer is the team-sharing mechanism; the Settings override layer is the personal one. This split (shared file vs. local override vs. machine default) is the most reusable design idea here.

### Gaps
- No per-project keybinding sets; only `script.<id>.run` commands are project-aware. Not verified whether two projects with the same script id share a binding.
- "Default branch" is not a project setting; base branch is chosen per thread (and auto-pull keeps the default branch current). Not verified in UI.

---

## 4. Git integration tied to projects (worktrees, branches, PRs, diffs, checkpoints)

### Takeaway
Each thread runs either **in the project folder ("local")** or **in its own worktree on its own branch**; the default mode is a project/environment/`t3.json` setting. Worktree creation, setup scripts, cleanup rules, commit/push/PR, PR watching, review, stacks and rewind are all wired to the thread, with multi-repo projects getting one worktree per selected repository.

### Cited Findings
- "Threads in one checkout share files and a branch. Choose **New worktree** for isolation, or **New thread in this worktree** in the branch toolbar to share one." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- Multi-model fan-out: "Shift-click several models in a new Git thread to give each the same prompt in its own worktree." — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- Worktree settings: "In **Settings → Worktrees**, choose branch naming, submodule depth and the location for new worktrees." Sparse checkout via `worktreeSparsePatternsPath`. v0.1.0 added choosing where worktrees are created, per-project branch names, and the shorter `t3/` branch prefix. — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md), [Release v0.1.0](https://github.com/pingdotgg/t3code/releases/tag/v0.1.0)
- Multi-repo worktree threads: "**New worktree** creates a thread folder matching the project layout, giving each selected repository its own worktree on the thread's branch." All repos are preselected when there are 8 or fewer; repos can be added to a running thread; non-repo files in a plain project folder are linked, not copied. Custom `worktreeLayout` create/remove commands receive `T3_PROJECT_ROOT`, `T3_WORKTREE_ROOT`, `T3_WORKTREE_BRANCH`, `T3_WORKTREE_BASE`, `T3_WORKTREE_REPOSITORIES`. — [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)
- Storage cleanup: "**Settings → Worktrees → Cleanup** is off by default. Choose inactivity, settlement or merge rules." Protection levels: Uncommitted changes / Edited tracked files / Any local files. "Sending another message recreates a removed worktree on its branch or commit. **Scratch files have no Git recovery.**" — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md)
- Auto-pull of the default branch: "Enable **Settings → Source control & issues → Automatically pull** for clean default branches with an upstream." (also a per-project override). — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md)
- Git actions: commit, push, open PR (must be switched on in Settings → Appearance → Thread details → Git actions on web/desktop). Diff panel sources: Latest turn / Turn N / Uncommitted / Changes (vs base branch) / Commits (last 100); line comments are collected and sent to the agent. — [source-control.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md)
- PRs: "Open PRs matching the branch link automatically"; PR watching wakes the agent on checks, reviews, comments, conflicts, merge/close; in-app PR review with draft comments, AI "review guide", merge stack / rebase stack for GitHub stacks. — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [source-control.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md)
- Hosts supported: GitHub (incl. Enterprise), GitLab, Forgejo/Gitea, Bitbucket Cloud and Data Center, Azure DevOps, GitCafe, Cursor Origin, TanStack Source. Issue trackers: Linear, Jira Cloud ("Open issues" → "Link to this thread"). — [source-control.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md)
- Checkpoints / rewind: "**Edit from here** ... **Revert and keep changes** rewinds the conversation and preserves files. **Revert files too** restores the checkpoint, discarding your own later edits. It requires an unshared worktree." In multi-repo projects rewind "restores every repository with an earlier snapshot". Internals: "Keep checkpoints off the user's branch." — [composer.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/composer.md), [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md), [01_architecture.md](https://github.com/pingdotgg/t3code/blob/main/docs/internals/01_architecture.md)
- `/fork` starts another thread from the last completed reply; v0.1.0 allows forking from any finished run. — [composer.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/composer.md), [Release v0.1.0](https://github.com/pingdotgg/t3code/releases/tag/v0.1.0)
- Theo (t3dotgg) on X, comparing with Conductor: Conductor "has better UX still, especially around worktrees"; T3 Code "works much better with codex and slightly worse with Claude"; main differentiator is open source. Date not captured (tweet ID suggests ~March 2026). **Search snippet only, unverified.** — [x.com/theo/status/2036875737266000048](https://x.com/theo/status/2036875737266000048)

### Inferences
- The unit of isolation is the **thread**, not the project: project = where and with what defaults, thread = branch + worktree + PR + terminals + checkpoints.
- Worktree disk use is a known pain point (cleanup rules, sparse checkout, `node_modules` removal are all mitigation features). A third-party review snippet mentions a user clearing 500 GB (unverified).

### Gaps
- Default worktree directory path and naming not confirmed (configurable via `worktreesDirectory`; default value is empty string in the schema).
- No Git history view (open request #6943, 38 upvotes) and no Jujutsu support (#18468, 59 upvotes) — from the Ideas list; not checked for later changes.

---

## 5. Terminals, previews, plan mode, parallel agents and remote access — as they relate to projects

### Takeaway
Everything execution-related hangs off the thread inside a project: terminals, in-app browser preview started by a project action, side chats, subagents in their own worktrees, and scheduled tasks. Remote access is organised around **environments** (machines): one client shows projects from several machines, can balance new threads across them and can move a thread (with its files) to another machine.

### Cited Findings
- Right-panel tabs per thread: Browser, Terminal, Files, Diff, Pull request, Linked items, Device, Side chat. — [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)
- Terminals run on the environment's host with persistent scrollback (5,000 lines / 8 MiB per terminal); project actions run "in a T3 terminal at the project root"; settling a thread closes idle terminals. — [terminal.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/terminal.md), [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md)
- Preview: a project action can declare `previewUrl` + `autoOpenPreview` to open the in-app browser when the dev script starts (desktop only); remote ports can be forwarded from a remote environment. — [t3-json.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md), [remote-access.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)
- Subagents: "ask the agent to delegate each task in a separate Git worktree"; same machine or linked machine; delegated agents cannot exceed parent permissions; subagent threads are read-only for provider-native agents. — [subagents.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/subagents.md)
- Environments: "Each computer running your agents is an **environment**." Free T3 Connect links up to 3 host machines (10 with T3 Chat Pro, 100 with Premier); phones/browsers do not count. — [docs/user/README.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/README.md), [remote-access.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)
- Load balancing: with 2+ machines, "auto-select a host for new threads in shared projects"; per machine Prefer / Normal / Less often / Manual only. — [remote-access.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)
- "Continue on another machine": moves an idle thread; "Choose **Add project and move** to clone a missing project"; unpushed commits, edits and new files travel into a new worktree; ignored files stay; the original becomes read-only. — [remote-access.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)
- Guest links (Labs): share one thread read-only for 24 h in one browser; guests can propose messages the owner must approve. — [remote-access.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md)
- Outside agents via MCP: `t3_thread_launch` takes a `projectId` or `scratch: true`; "**Access covers the environment.** A project ID selects a target without restricting access to it." Host CLI: `t3 thread start|send|show|configure|settle|list`, `t3 project add`. — [outside-agents.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md), [cli.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/cli.md)
- Mobile apps (iOS App Store, Google Play) and web client `app.t3.codes` connect to the same servers; mobile reuses the last project for new threads by default. — [README.md](https://github.com/pingdotgg/t3code/blob/main/README.md), [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md)

### Inferences
- Access control is **per environment, not per project** — the docs explicitly warn about it. A project-scoped permission/sharing boundary is absent.
- Plan mode is a per-thread interaction mode (`interactionMode`, `hasActionableProposedPlan` on the thread record); it has no project-level organisation aspect beyond the default permission mode.

### Gaps
- Plan-mode behaviour was not read in detail (`permission-modes.md` not fully reviewed).
- Multiple-window support is only a Labs "thread pop-out"; the request for full multi-window (#6740, 74 upvotes) remains open per the Ideas list.

---

## 6. Persistence and sync (where state lives, import, sharing between machines)

### Takeaway
State is **local to each machine's server**: an event-sourced SQLite database under `~/.t3/userdata`. There is no cloud copy of projects or threads; "sync" means clients connecting live to several servers, plus explicit import, move and clone operations.

### Cited Findings
- Database: `~/.t3/userdata/statev2.sqlite` (plus `-wal`/`-shm`); "Before 0.1.0 use `state.sqlite`." Settings file: `~/.t3/userdata/settings.json`. — [updating.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/updating.md), [tools.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/tools.md)
- Architecture: "Acknowledgement means intent committed. Commit events, projections, receipts and outbox together." "The bounded log cannot rebuild projections. Preserve them and keep old events decodable across upgrades." Step retention can prune steps. — [01_architecture.md](https://github.com/pingdotgg/t3code/blob/main/docs/internals/01_architecture.md)
- V1 → V2: "First launch copies `state.sqlite` to `statev2.sqlite`. Later changes don't sync. Messages carry over, live sessions and checkpoints don't." "T3 Code does not have a whole-thread export command." — [updating.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/updating.md)
- Import of existing sessions: Claude Code, Codex and Pi; last 30 days; per project max 100 conversations or 4 GiB per pass; "Imported threads keep the first prompt and recent messages (200 total), omitting attachments and tool activity." — [install.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md)
- Folder locations: new projects `~/.t3/projects`, scratch threads `~/.t3/scratch`, worktrees in a configurable directory. — [source-control.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md), [thread-sidebar.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md), [settings.ts](https://github.com/pingdotgg/t3code/blob/main/packages/contracts/src/settings.ts)
- Settings scope: "**All environments** changes connected machines only." "Never redirect a settings write to another host." Client preferences (appearance, confirmations) stay on the device. — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md), [01_architecture.md](https://github.com/pingdotgg/t3code/blob/main/docs/internals/01_architecture.md)
- Project pin/archive across machines requires each machine to be connected: "Connect every machine with that project first." Tracked folders "are per machine". — [project-settings.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md), [multi-repo-projects.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md)
- Restart resilience: "Continue threads after restarts" is on by default; active threads resume after update, crash or reboot. — [updating.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/updating.md)
- Maintenance: `t3 doctor` inspects database size and reclaims disk space. — [cli.md](https://github.com/pingdotgg/t3code/blob/main/docs/user/cli.md)

### Inferences
- Because each machine owns its own project records, a "project" seen on two machines is two records merged in the client by repository identity; folders without a Git remote cannot be matched across machines that way (a user in #11998 notes about half their projects have no remote).
- No export and a lossy import (200 messages, no tool activity) mean portability of project history is weak.

### Gaps
- Table-level schema of `statev2.sqlite` was not inspected.
- Whether thread groups and tags sync across clients for the same environment or only "joined by id" across environments was not tested.

---

## 7. What users ask for or complain about regarding project management

### Takeaway
The demand is clearly for **a level of organisation above the project** (Spaces / folders of projects / saved filters) and for **freer movement between projects**; maintainers shipped multi-repo projects, Move to project and thread groups in Nov–Dec 2026 but have not answered the Spaces/folders requests, and have said they are "not currently looking to make large changes" to the sidebar. Feature PRs without a maintainer-approved discussion get closed, so several users run forks.

### Cited Findings
**Top "Ideas" discussions (sorted by votes, 30 Dec 2026)** — [Ideas list](https://github.com/pingdotgg/t3code/discussions/categories/ideas?discussions_q=is%3Aopen+category%3AIdeas+sort%3Atop), [search "sidebar project"](https://github.com/pingdotgg/t3code/discussions?discussions_q=sidebar+project+sort%3Atop)

| # | Title | Opened | Upvotes | Comments | Status |
|---|---|---|---|---|---|
| 7041 | Is there a way to work with multi-repo projects? | 27 Mar 2026 | 177 | 79 | Shipped Nov 2026 (v0.1.13) |
| 6733 | Multiple Spaces for organizing projects and threads (Arc/Zen-style) | 22 Apr 2026 | 93 | 37 | Open, no maintainer reply |
| 11998 | Manual, collapsible thread groups with optional colors | 16 Sep 2026 | 82 | 40 | Partly shipped (Labs, ~8 Dec 2026) |
| 14973 | Setting for where New project creates folders | 3 Oct 2026 | 79 | 32 | Open |
| 23882 | Move a thread into another project | 22 Oct 2026 | 74 | 33 | UI shipped ~Dec 2026 (PR #47234) |
| 6740 | Multiple Window Support | 29 Apr 2026 | 74 | 52 | Open (Labs pop-out only) |
| 6857 | Rehome an existing thread to another project | 2 Aug 2026 | 64 | 17 | Same as 23882 |
| 6955 | Add an environment filter to the Sidebar | 11 Aug 2026 | 59 | 24 | Open on the page; filter present in HEAD source |
| 6905 | Support `.worktreeinclude` when creating worktrees | 8 Aug 2026 | 55 | 18 | Open |
| 31157 | Sidebar: show child threads nested under the thread that opened them | 4 Nov 2026 | 50 | 15 | Open |
| 35227 | Per-project GitHub account selection | 12 Nov 2026 | 49 | 19 | Appears shipped (docs describe it) |
| 6964 | Allow Sidebar V2 threads to be sorted by recent activity | 12 Aug 2026 | 34 | 24 | Open |
| 34694 | Group projects into collapsible folders in the sidebar | 12 Nov 2026 | 29 | 31 | Open, no maintainer reply |
| 15076 | Opt-in auto-archive for threads that stay settled | 3 Oct 2026 | 28 | 5 | Open |
| 16459 | Snooze a thread until its pull request changes | 6 Oct 2026 | 28 | 11 | Open |
| 25969 | Keybinding to open the sidebar's project filter | 27 Oct 2026 | 24 | 6 | Open |
| 7061 | Add folders of projects | 7 Mar 2026 | 7 (14 👍) | — | Open, no maintainer reply |

**Multi-repo (before it shipped)** — [Discussion #7041](https://github.com/pingdotgg/t3code/discussions/7041)
- katafractari, 29 Oct 2026 (5 votes): this is "the only issue that is currently keeping me from completely switching to T3 Code!"
- stefanvandervelden-zipline, 7 Aug 2026: "The lack of multi-repo support is basically preventing me from being able to really use T3 Code at work."
- xornet-sl, 1 Nov 2026 (4 👍): "Repo is a tool of delivering changes. It might not represent the system layout at all."
- RonnyMarkus, 6 Nov 2026: wants one primary repo plus extra context folders, some editable, some without Git. Arohtea, 7 Dec 2026 (8 votes): wants "Add folder" in the project menu.
- Open follow-up (2 Dec 2026): does issue/PR discovery work for multi-repo projects? No answer.

**Spaces / folders of projects (not shipped)**
- #6733 asks for named, switchable Spaces each with its own projects and threads: switcher in the sidebar, create/rename/reorder/delete, move projects by drag-and-drop or menu, shortcut to switch, new projects default to the active Space. Author (22 Oct 2026, 5 votes): "it's closer to switching orgs or accounts than to folders or tags." stevebaxter (8 Oct 2026, 4 votes) wants switching to swap the whole configuration to keep work and personal data separate. A community PR (#22655) was reportedly closed for lack of prior maintainer approval. Narrower fallbacks proposed in December: saved views on the project filter (gsemet, 28 Dec 2026). — [Discussion #6733](https://github.com/pingdotgg/t3code/discussions/6733)
- #34694: "With a few dozen projects, the sidebar's project list is one long flat list." Asks for named groups holding projects, collapsible, showing total thread count and working/attention indicator when collapsed. forcequit-me (16 Nov 2026): "I keep about 40 projects in categories on disk." mbkkong (12 Dec 2026, 2 votes): thread groups "flattens everything to Group > Threads instead of Group > Projects > Threads." robrab2000 (17 Dec 2026), after trying thread groups: "I find it harder to see at a glance what's just finished and needs my attention." gsemet (28 Dec 2026, 3 votes): "Now that thread groups exist, are you open to groups for projects too?" rgaufman (29 Dec 2026) is switching to a fork "until this is available." — [Discussion #34694](https://github.com/pingdotgg/t3code/discussions/34694)
- #7061 (7 Mar 2026): "it would be very useful to have the option to organize the projects in the side-bar in a folder structure." sqr-vein (26 Dec 2026): "a huge quality-of-life improvement." — [Discussion #7061](https://github.com/pingdotgg/t3code/discussions/7061)
- Issue #46122 "nested project folders and thread groups in sidebar" was closed as not planned on 30 Nov 2026, redirected to Discussions (feature ideas are not accepted as issues). — [Issue #46122](https://github.com/pingdotgg/t3code/issues/46122)

**Thread groups** — [Discussion #11998](https://github.com/pingdotgg/t3code/discussions/11998)
- Original post (16 Sep 2026): "A project is the right execution boundary, but it is not always the right organizational boundary."
- umitaltintas (19 Sep 2026, 3 👍): manual groups beat automatic ones; about half their projects have no git remote so repo-based grouping fails.
- Quoted maintainer stance (juliusmarminge, closing PR #26714): "not currently looking to make large changes like this to the sidebar."
- After Labs release, AriMKatz (21 Dec 2026) asks for nested groups inside and outside projects. Colours (in the original request) are not in the shipped schema (group has name + icon only).

**Sidebar ordering and the flat inbox** — [Discussion #6964](https://github.com/pingdotgg/t3code/discussions/6964)
- Original (12 Aug 2026): "Sidebar V2 keeps active threads in creation order"; returning to an older thread leaves it "far down the list".
- lexabu (7 Oct 2026): "the thread I'm working in keeps getting buried under ones I made more recently." sergiiopm (20 Oct 2026): pins are "doing the job sorting should do." miilv (25 Oct 2026): "it's mobile where this hurts." unthingable (2 Dec 2026, 3 votes): wants activity sorting both flat and within project folders. bsmassena found that sorting on any activity makes threads jump on every agent reply and settled on "last user message".
- After the Boring sidebar merged, users asked for thread sorting, a sort control in the header, drag-based manual project order, compact rows, a per-folder visible-thread limit, "Show only this project", pinned threads inside folders. — [PR #21039](https://github.com/pingdotgg/t3code/pull/21039)

**Moving threads / scratch promotion** — [Discussion #23882](https://github.com/pingdotgg/t3code/discussions/23882)
- "A chat often starts under **No project** and then turns into work that belongs in a real project." taham8875 (11 Nov 2026): **Turn into project** creates a separate one-thread project (clutter). After shipping: agents/MCP still cannot re-home a thread (Yevanchen, 9 Dec 2026); spem (1 Dec 2026) wants it in the sidebar right-click menu; leonhoulier (12 Nov 2026): Grok could not resume a session after a folder move while Claude and Codex could.

**Where new projects are created** — [Discussion #14973](https://github.com/pingdotgg/t3code/discussions/14973)
- "New project always creates its folder at `<T3 home>/projects/<slug>`." mstormo (2 Nov 2026, 6 votes): "Please just use the folder specified in 'Add project starts in'"; argues the `~/.t3` location makes little sense. jorgitin02 (4 Oct 2026, 4 votes) wants to choose the destination in the New project dialog.

**Several machines** — [Discussion #6955](https://github.com/pingdotgg/t3code/discussions/6955)
- boblangley (26 Oct 2026, 10 votes): "having my work computer show all of the personal threads is distracting when I don't want it to be." ninbura (22 Nov 2026): pinned threads from five machines pile up on each machine.

**General reception (third-party, search snippets only, unverified)**
- One reviewer calls the app "very buggy" and lacking "a huge amount of features"; an r/theprimeagen skeptic calls such apps "a design layer on top of Claude Code". Positives cited: Linux and Android support versus Codex app / Conductor. — [continuumcode.ai review](https://continuumcode.ai/guides/t3-code-review/), [Medium: T3 Code vs Codex](https://medium.com/@springmusk/t3-code-vs-codex-is-the-free-gui-actually-better-352df1c23932)

### Inferences
- Ranked by votes, the unmet needs are: (1) a container above projects that also separates work/personal contexts (Spaces, 93), (2) choice of where projects are created (79), (3) multi-window (74), (4) per-machine filtering (59), (5) thread sort by "last user message" (34), (6) folders of projects (29 + 7).
- Users repeatedly want a collapsed container to show an **aggregate status** (count + needs-attention dot). T3 implemented this for project folders in Boring mode; it is the detail that makes any grouping usable.
- Automatic grouping by Git remote is not enough: it fails for remote-less folders and wrongly merged forks (fixed in v0.1.0). Manual grouping is preferred by commenters.
- The governance model (ideas need maintainer approval; PRs otherwise closed) produces visible frustration and forks. That is context for reading "open, no reply" — it does not mean the idea was rejected.

### Gaps
- **Reddit, Hacker News, X and YouTube comments could not be read** (hosts blocked); a search for an HN thread found none. User feedback here is therefore almost entirely from GitHub, which over-represents power users.
- Reaction counts per comment are as relayed by the fetch summaries; a few may be vote counts rather than emoji reactions.
- GitHub star count and total issue counts not retrieved (API blocked). A third-party snippet says 20,000 stars on 27 Aug 2026 (unverified).

---

## 8. What changed recently (2026 timeline)

### Takeaway
2026 was a year of rapid change: a flat inbox sidebar (mid-2026), the Orchestrator V2 rewrite going stable as v0.1.0 on 15 Oct 2026, then in ten weeks project folders in the sidebar, multi-repo projects, Move to project and thread groups. Cadence is extreme (several nightlies a day, ~50–90 changes each; 18 stable 0.1.x releases in ~11 weeks).

### Cited Findings
- 7 Mar 2026: "Add folders of projects" first requested (#7061); 27 Mar 2026: multi-repo question (#7041). — [Discussion #7061](https://github.com/pingdotgg/t3code/discussions/7061), [Discussion #7041](https://github.com/pingdotgg/t3code/discussions/7041)
- By 12 Aug 2026: "Sidebar V2" (flat, creation-ordered active threads with Pinned/Snoozed/Settled) is in use. — [Discussion #6964](https://github.com/pingdotgg/t3code/discussions/6964)
- 15 Aug 2026: feature-request issues were bulk-converted to Discussions (several discussions carry "converted from issue" on that date). — [Discussion #6733](https://github.com/pingdotgg/t3code/discussions/6733), [Discussion #7061](https://github.com/pingdotgg/t3code/discussions/7061)
- **15 Oct 2026 — v0.1.0**, first stable Orchestrator V2 (nightly since early October): one-way DB copy from V1; V1 and V2 clients/servers cannot connect; sidebar status (working/waiting/limited/failed); server-side settling aware of linked PRs, pins and background work; beta Working section; thread-details panel (workspace, Git, scripts, linked PRs, automations, lineage); fork from any finished run; switch provider/model between turns; Limited state with resume-at-reset; choose worktree location and per-project branch names; `t3/` branch prefix; project actions on settle; scheduled tasks filterable by project and environment; forks no longer merged into upstream's project group. — [Release v0.1.0](https://github.com/pingdotgg/t3code/releases/tag/v0.1.0)
- 17–28 Oct 2026: Boring sidebar (group by project) PR; legacy sidebar removed. — [PR #21039](https://github.com/pingdotgg/t3code/pull/21039)
- 31 Oct 2026: t3dotgg "on it" for multi-repo; ~21 Nov nightly; **26 Nov 2026 — v0.1.13** stable includes multi-repo fixes (child repos checked out later are tracked, per-repo PR diff stats), project actions menu re-reads `t3.json` each time, auto-pull keeps unviewed project roots current. — [Discussion #7041](https://github.com/pingdotgg/t3code/discussions/7041), [Release v0.1.13](https://github.com/pingdotgg/t3code/releases/tag/v0.1.13)
- ~Early Dec 2026: "Move to project…" in the UI (PR #47234); ~8 Dec 2026: thread groups in Labs (PR #51000). — [Discussion #23882](https://github.com/pingdotgg/t3code/discussions/23882), [Discussion #11998](https://github.com/pingdotgg/t3code/discussions/11998)
- 29–30 Dec 2026 nightlies (v0.1.19-nightly): thread-group bulk actions (beta) fixes; "Project-folder threads follow the branch their agent checks out"; pinned threads reorderable in Boring sidebar; project scripts editable from the actions menu on touch devices; "New thread on branch" sidebar item restored; mobile gets a page per machine in Environments. — [Releases](https://github.com/pingdotgg/t3code/releases)
- Release tags confirm the cadence: `v0.0.4x` previews through early Oct 2026, `v0.1.0` → `v0.1.18` between 15 Oct and late Dec 2026; 1,433 tags in total. — [Tags](https://github.com/pingdotgg/t3code/tags)
- Positioning in README (Dec 2026): "The open-source control plane for coding agents." MIT-licensed source, trademarked name; "Features need an approved discussion first." — [README.md](https://github.com/pingdotgg/t3code/blob/main/README.md)

### Inferences
- The direction of travel is from "repo-centric chat list" to "attention inbox + folder-based multi-repo projects + user-defined groups". Project-level hierarchy (Spaces/folders) is the obvious next gap and is unaddressed as of 30 Dec 2026.
- With this release pace, any feature inventory dates quickly; anything marked Labs/beta here (thread groups, pop-out windows, guest links, Working section) may change within weeks.

### Gaps
- Release notes for v0.1.1–v0.1.12 and v0.1.14–v0.1.18 were not read individually; exact versions for Move to project (v0.1.14?) and thread groups (v0.1.16?) come from user comments.
- First public release date and early-2026 feature set (V1) not researched; the unverified "Sidebar V2, nightly, 27 July 2026" date comes from an AI-maintained news site snippet.
- Theo's videos/posts announcing these features were not accessible.
