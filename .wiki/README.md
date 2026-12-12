# .wiki

Live knowledge base of the `campaign/performance` campaign (PR #5016). `.gitignore` ignores `.wiki/`, but this branch force-tracks it for cross-machine handover: stage a new page with `git add -f`, and remove the folder with `git rm -r .wiki` as the campaign's last commit before PR #5016 merges.

Every worker keeps its pages current: correct or delete a stale fact the moment it is disproved, and write a finding when it is verified. Write under the [prompting documentation rules](../.agents/skills/prompting/documentation.md). A stale fact in another owner's page goes to that owner as a Cross-owner request.

## Pages and owners

| Page | Holds | Owner |
| --- | --- | --- |
| [Implementation gaps](issues/implementation-gaps.md) | Missing scene compositions, command replacements and unresolved campaign scope | inventory |
| [Test gaps](issues/test-gaps.md) | Test coverage and stabilization work after the result migration | frames |
| [Remaining optimization](optimization/remaining.md) | Historical timings, current implementation and experiments to run after stabilization | inventory |
| `issues/dossier.md` | Verdict, owner and dependencies of every issue; resolved-awaiting-merge table; cross-owner requests | triage-wiki; each request line belongs to its writer and its path owner |
| `issues/triage-wiki-handover.md` | triage-wiki's state at the stop and on the 64 GB machine, the lost-work triage, steps left to the merge, the PR body's closing lines, audit method, findings, warnings | triage-wiki |
| [`issues/audit-record.md`](issues/audit-record.md) | The auditor's record: rules enforced, every audit and warning, CI per pushed head, open findings | auditor |
| `architecture/machine-lock.md` | Heavy-run slots on the shared machine | shared: triage-wiki writes the protocol text (the lead's decision, 2026-12-10 09:55), and each worker edits only its own slot lines |
| `architecture/motion-core.md` | Motion-core map, solvers, causes found | motion-core |
| `architecture/motion-core-handover.md` | Motion-core's uncommitted work, findings, designs and open requests at the 12:59 stop | motion-core |
| `architecture/render.md` | Per-frame draw path | render-perf |
| `ci/inventory.md` | CI reds, causes, fixes, campaign-only CI | tests-ci |
| `ci/handover.md` | tests-ci's handover at user order 11: finished work, uncommitted changes, accepted issues, warnings | tests-ci |
| `optimization/plan.md`, `solve-structure.md`, `fail-fast.md`, `rebaseline.md` | Motion solver optimization plan and measurements | motion-core |
| `oss/solver-speed.md`, `oss/precompute-sampling.md` | Open-source solver and prepare-then-sample studies | motion-core |
| `oss/render-readback-and-clone-identity.md` | Readback and clone-identity sources | render-perf |
| `oss/render-pose-face.md` | Sources behind the pose pass's face keypoints (#3542) | render-perf |
| `oss/rigging-standards.md` | Rigging standard of #5055 | motion-visual |
| `oss/scaffold-cli.md` | Sources reused by the CLI and template | scaffold-cli |
| `performance/motion-baseline.md` | Pre-campaign motion test times | motion-core |
| `performance/motion-combat-rows.md` | Cost of the combat rows | motion-combat |
| `performance/motion-everyday-round1.md` | Cost of the everyday exercise rows | motion-everyday |
| `performance/render-findings.md`, `render-gpu-inventory.md`, `render-perf-handover.md` | Render causes, applied changes, GPU inventory; the handover at user order 11 (uncommitted changes, issue states, next steps) | render-perf |
| `performance/scaffold-cli-startup.md` | CLI startup and host costs | scaffold-cli |
| `scaffold/audit.md` | Scaffold and CLI completeness audit | scaffold-cli |
| `scaffold/handover.md` | scaffold-cli's state at user order 11: uncommitted changes, commit plan, issue states | scaffold-cli |
| `visual/inventory.md`, `polygon-man.md`, `archetype-findings.md`, `entity-archetypes.md`, `motion-visual-handover.md` | Capture inventory, polygon man, archetype findings; the handover at user order 11 (unverified commits, issue states, next steps) | motion-visual |
| `visual/combat-scope.md` | Combat scope, rounds and captures | motion-combat |
| `visual/everyday-exercise-round1.md` | Everyday exercise round | motion-everyday |

## Handover

The latest #5117 result migration pause is recorded in [IAutoMovieResult refactor handoff](result-refactor-handoff.md). Start there for the product revision, preserved edits, remaining consumers and CI checks. The campaign handovers below are historical.

User order 11 (received by the lead at 12:59 KST on 2026-12-10) stopped every worker and had each write its record here. Start from [issues/dossier.md](issues/dossier.md), which holds every issue's owner and state, its section "Handover at the stop" grouping them, and the open requests between owners; then read the owner's record. Every worker and the auditor have a handover page (13:16 KST):

| Worker | Handover page | Other record pages |
| --- | --- | --- |
| motion-core | [architecture/motion-core-handover.md](architecture/motion-core-handover.md) | [architecture/motion-core.md](architecture/motion-core.md), [optimization/plan.md](optimization/plan.md), [solve-structure.md](optimization/solve-structure.md), [fail-fast.md](optimization/fail-fast.md), [rebaseline.md](optimization/rebaseline.md), [oss/solver-speed.md](oss/solver-speed.md), [oss/precompute-sampling.md](oss/precompute-sampling.md), [performance/motion-baseline.md](performance/motion-baseline.md) |
| motion-combat | [visual/combat-scope.md](visual/combat-scope.md) (its handover, 5bb878cbcf at 13:06) | [performance/motion-combat-rows.md](performance/motion-combat-rows.md) |
| motion-everyday | [visual/everyday-exercise-round1.md](visual/everyday-exercise-round1.md) (its handover, b6f5a5ea87 at 13:06) | [performance/motion-everyday-round1.md](performance/motion-everyday-round1.md) |
| motion-visual | [visual/motion-visual-handover.md](visual/motion-visual-handover.md) (ebaca4f16e at 13:17) | [visual/inventory.md](visual/inventory.md), [polygon-man.md](visual/polygon-man.md), [archetype-findings.md](visual/archetype-findings.md), [entity-archetypes.md](visual/entity-archetypes.md), [oss/rigging-standards.md](oss/rigging-standards.md) |
| render-perf | [performance/render-perf-handover.md](performance/render-perf-handover.md) | [architecture/render.md](architecture/render.md), [performance/render-findings.md](performance/render-findings.md), [render-gpu-inventory.md](performance/render-gpu-inventory.md), [oss/render-readback-and-clone-identity.md](oss/render-readback-and-clone-identity.md), [oss/render-pose-face.md](oss/render-pose-face.md) |
| tests-ci | [ci/handover.md](ci/handover.md) | [ci/inventory.md](ci/inventory.md) |
| scaffold-cli | [scaffold/handover.md](scaffold/handover.md) (b899f20bc9 at 13:07) | [scaffold/audit.md](scaffold/audit.md), [performance/scaffold-cli-startup.md](performance/scaffold-cli-startup.md), [oss/scaffold-cli.md](oss/scaffold-cli.md) |
| auditor | [issues/audit-record.md](issues/audit-record.md) | none |
| triage-wiki | [issues/triage-wiki-handover.md](issues/triage-wiki-handover.md) | [issues/dossier.md](issues/dossier.md), this README, the protocol text of [architecture/machine-lock.md](architecture/machine-lock.md) |

### Resumed on the 64 GB machine

The lead pushed 9088fc796e at 13:25 KST and, on the user's order of 13:47 KST, resumed the campaign on another machine (64 GB of RAM installed, 59.6 GiB visible to Windows) under a new account. The new roster's threads started between 14:03 and 14:10 KST on 2026-12-10; each thread ID is `thread:delegated-task:command%3Amcp%3Ae4657b82-f918-4f3b-a5c4-6d74431ed6ef%3Adelegate-task%3A` followed by its suffix:

| Agent | Thread suffix | Started (KST) |
| --- | --- | --- |
| motion-core | `b1c34759-bc6b-4a66-8e62-ddf4db04c3b6` | 14:03:30 |
| motion-combat | `aa0e28fc-a220-4f91-8c92-5786d5e11aab` | 14:04:15 |
| motion-everyday (replaced 16:15:17) | `dfbe5fd3-1a17-4488-bc8f-f678f6abc3f6` | 14:05:04 |
| motion-visual (replaced 16:33:04) | `40a89b43-7dcf-488f-818e-e98c8ffbac5a` | 14:05:49 |
| render-perf | `7357d434-15b0-4183-8c7d-585f0cd38dfb` | 14:06:34 |
| scaffold-cli | `b0c51d76-d0db-44fb-a906-2a66ffdb402f` | 14:07:20 |
| tests-ci | `4fa2574b-e7ce-4371-86f4-0e29e7466dd2` | 14:08:06 |
| triage-wiki | `7829b075-853c-4146-9ec2-71445032d3ca` | 14:08:44 |
| auditor | `fb3c7136-4f70-4b15-946b-98711e9f63cc` | 14:09:54 |

Between 15:28 and 15:47 KST the lead replaced six of them under [supervisor.md](../.agents/skills/multi-agent/supervisor.md), each for repeating a corrected violation (`issues/audit-record.md`): motion-core (warning 63 after 57), motion-combat (68 after 53), scaffold-cli (67 after 59), triage-wiki (a turn ended waiting after 60), tests-ci (69 after 66) and render-perf (73 after 62, waiting). Their threads above are read-only records now; message only the successors below. A peer's message at 15:38:55 revived motion-combat's replaced thread, which committed 56cd46b8b2 before the lead cancelled its run at 15:44:42 (audit 28). The one shared test watch stopped with the replaced tests-ci at 15:41:07, and its successor restarted it: `type.watch.log` begins a rebuild at 15:41:10. tests-ci stopped that watch as hung at 16:23:49 and started the current one at 16:23:53 (node 40768; `ci/handover.md`). At 15:56:45 the lead stopped motion-core's successor `8a4d6b2c` too (warning 76 after 74) and started `4e8b1d3a` at 15:58:59. Messages sent to `8a4d6b2c` after the stop (scaffold-cli's of 15:57, motion-visual's of 15:59, motion-combat's of 15:59 to 16:02) restarted that thread, which answered that it was paused and made no tool call; their dossier lines carry the requests to the new motion-core. At 16:15:17 the lead stopped motion-everyday `dfbe5fd3` (warning 77 after 65) and started `7d2f4b6e` at 16:17:45. At 16:21:50 it stopped triage-wiki `3b7e9d1f` (warning 80 after 75) and started `5a9c3e7b` at 16:23:59. At 16:33:04 it stopped motion-visual `40a89b43` of the first table (warning 83 after 64) and started `8c2e4a6f` at 16:34:41; motion-core's message of 16:34:40 revived `40a89b43`, which ran read-only commands until the lead stopped it again at 16:35:23. At 16:53:03 it stopped scaffold-cli `5f3c2e1a` (warning 85 after 78) and started `1d66c02a` at 16:54:47. At 17:47:01 it stopped tests-ci `9e2a4c6b` (warning 92 after 90; the lead's order says about 17:46:50, and 17:47:01 is the thread record's completion of its interrupted run) and started `450e4151` at 17:48:49, under another prefix (its full ID is in the table's note). The shared watch stopped with `9e2a4c6b` at about 17:47, and the new tests-ci restarted it at 17:49:23 (launcher node 41824, `ci/handover.md`). That watch hung, and tests-ci restarted it at 18:21:42-18:21:43 (launcher node 46652, ff86f50616). At 18:03:29 the lead stopped motion-core `4e8b1d3a` (warning 96 after 81: `git grep … | sort -u` at 17:51:55, as the stop record says; the lead's `task_cancel` was at 18:03:27, by brief r4 and warning 99) and started `ef510e83` at 18:05:45, under the same prefix as tests-ci `450e4151`. Two messages revived the stopped `4e8b1d3a` afterwards, motion-visual's of 18:04:37 (run from 18:04:37 to 18:05:01) and its queued one of 17:07 (18:05:08 to 18:05:13); in both it only replied and edited nothing. Warning 99 lays the 18:04:37 send to the lead: its routing order reached motion-visual only at 18:05:57, as in warning 87. The lead replaced render-perf `2c4e6a8b` at about 18:39 (warning 103 after 84, tooling: a `sed` at 18:18:01 and a temporary folder of `campaign-capture` 48471870053's logs from 18:26:57 to 18:30:56, `performance/render-perf-handover.md`): its successor `0eba17f1` started at 18:39:12, and the interrupted run of `2c4e6a8b` ended at 18:39:19 (brief r5 gives the launch at 18:39:11 and the cancel at 18:39:15). A queued run on `2c4e6a8b` from 15:56:04, triage-wiki's #5083 routing, never started; render-perf had taken #5083 in that run and landed it in 2be5ded00a. The lead replaced scaffold-cli `1d66c02a` at about 18:55 (warning 107 after 91, tooling; also 104, two times written without a clock reading, by brief r5), launching the successor first: `1c00d2cd` started at 18:55:24, and the interrupted run of `1d66c02a` ended at 18:55:29. A run queued on `1d66c02a` at 18:00:00 never started; triage-wiki's sends to it (#5097 at about 17:34, the restamp of 18:33) were both acted on. The watch of 18:21:42 hung on its pass begun at 18:46:51; tests-ci stopped launcher node 46652 and its children at 19:08:48 and started launcher node 49960 at 19:08:58 (705f4b906f, `ci/handover.md`). The lead replaced tests-ci `450e4151` at about 19:13 (warning 109 after 97, tooling, by its routing order of 19:14): its successor `619e9bbb` started at 19:13:47, and the interrupted run of `450e4151` ended at 19:13:51. A run queued on `450e4151` at 17:59:11 never started. triage-wiki's one send to it, the #5048 resend of about 17:49, reached its running turn, but the work stayed uncommitted, so triage-wiki resent it to `619e9bbb` at 19:15:29 with #5099. The lead replaced triage-wiki `5a9c3e7b` at about 19:21 (warning 110 after 108, tooling: `git grep … | sort -u` at 19:12:45): its successor `e2fe63a8` started at 19:21:31, and the interrupted run of `5a9c3e7b` ended at 19:21:39, after its last edits were committed in 25dfe49ce0. The times of these last ten replacements are the thread records' (`t3_thread_read`). Each successor's thread ID is `thread:delegated-task:command%3Amcp%3Aec6d3abb-9788-42e3-a969-f6a1e67bfa73%3Adelegate-task%3A` followed by its suffix:

| Agent | Thread suffix | Started (KST) |
| --- | --- | --- |
| scaffold-cli (replaced 16:53:03) | `5f3c2e1a-8b7d-4c6e-9a0f-1d2b3c4e5f60` | 15:30:24 |
| motion-core (replaced 15:56:45) | `8a4d6b2c-1e3f-4a5b-8c7d-9e0f1a2b3c4d` | 15:32:08 |
| motion-combat | `6c1f8e3a-4b5d-4f7a-8e9b-2c3d4e5f6a7b` | 15:33:22 |
| triage-wiki (replaced 16:21:50) | `3b7e9d1f-2a4c-4e6b-9d8f-0a1b2c3d4e5f` | 15:34:24 |
| tests-ci (replaced 17:47:01) | `9e2a4c6b-5d7f-4a1b-8c3e-6f0a2b4d6e8c` | 15:40:46 |
| render-perf (replaced 18:39:19) | `2c4e6a8b-1d3f-4b5c-9e7a-8f0b1c2d3e4f` | 15:47:45 |
| motion-core (replaced 18:03:29) | `4e8b1d3a-7c5f-4a2e-9b6d-1f0e3c5a7b9d` | 15:58:59 |
| motion-everyday | `7d2f4b6e-3a1c-4e8d-9b5f-0c6a2e4d8f1b` | 16:17:45 |
| triage-wiki (replaced 19:21:39) | `5a9c3e7b-2d4f-4b6a-8c1e-9f0d2b4a6c8e` | 16:23:59 |
| motion-visual | `8c2e4a6f-1b3d-4f5a-9c7e-0d2f4b6a8c1e` | 16:34:41 |
| scaffold-cli (replaced 18:55:29) | `1d66c02a-91a3-4112-884e-a9a44939b261` | 16:54:47 |
| tests-ci (replaced 19:13:51) | `450e4151-3d99-42fa-b2ce-f846a90d10fb` | 17:48:49 |
| motion-core | `ef510e83-c7c4-4339-ae66-02fb0a8ae57e` | 18:05:45 |
| render-perf | `0eba17f1-3410-4838-9e3a-8200af4e4009` | 18:39:12 |
| scaffold-cli | `1c00d2cd-28c3-4e59-8338-3f4299cb6cfe` | 18:55:24 |
| tests-ci | `619e9bbb-0589-4451-b3ed-06fe09cfe0f8` | 19:13:47 |
| triage-wiki | `e2fe63a8-ac47-4685-8a4c-80d49de0e242` | 19:21:31 |

The tests-ci thread of 17:48:49 and the motion-core thread of 18:05:45 have the prefix `thread:delegated-task:command%3Amcp%3A5d1f12ff-77e1-4158-8ecd-fe0ec87e1f33%3Adelegate-task%3A`, not the table's. The render-perf thread of 18:39:12, the scaffold-cli thread of 18:55:24, the tests-ci thread of 19:13:47 and the triage-wiki thread of 19:21:31 have the prefix `thread:delegated-task:command%3Amcp%3Aee17c4df-c8d0-4286-b342-a3698044679d%3Adelegate-task%3A`.

At about 19:43 KST the user ordered the session wound down, since the weekly usage limit is nearly spent. Every worker starts no new work, commits its paths, updates its handover page in one pass and reports once, and unfinished work passes to the next session. The lead relayed the order at 19:44 and writes the handover as a PR review comment on PR #5016. Each owner's handover page holds its state at the wrap-up: `issues/triage-wiki-handover.md` for the issues, the closing lines and the merge gate.

The lead's thread is `c0700abd-548d-4499-9b46-7c40c776871c`. This machine's previous roster stopped on the rate limit at 04:36 KST; its threads (the same prefix with `e50de406-4f14-4357-bdec-16179f50e8ff` in place of `e4657b82-f918-4f3b-a5c4-6d74431ed6ef`) are read-only records, and so are the other machine's, which stopped at 12:59 (`issues/audit-record.md` § Threads). That previous roster's unpushed work is kept untouched on this machine: branch `backup/performance-local-0436` (a808b08c21, 34 commits on 6cbf03ce90; its child 0a5ed23e60 holds the workers' uncommitted tree at 04:36) and `stash@{0}` (the same tree). Each owner triages its own paths into HEAD; deleting the branch and the stash is the user's decision. The user answered handover §6 at about 14:36 KST, relayed in the lead's brief r4: "여기서는 64기가 램 디바이스라 test ttsc watch 띄워도 됨" (this is a 64 GB device, so the test ttsc watch may run). That relaxes user order 6 on this machine to order A's single shared watch (Standing rules below); the machine-lock slots stand for heavy runs. [issues/dossier.md](issues/dossier.md) § Resumed on the 64 GB machine maps each unverified commit to its result in `test-run` 48471870048.

## Standing rules for every writer

- Read open-source sources first from the local corpus `D:/github/contributions` (115 repositories at 11:38 KST on 2026-12-10, among them three.js, trajopt, toppra, ruckig, Clarabel.rs, mujoco_mpc, drake, bullet3, fcl, JoltPhysics, ozz-animation, godot, mpfb2 and makehuman; mujoco, dm_control, pinocchio, glTF and vrm-specification are not there). The handover's `d:/github/samchon/contributions` does not exist.
- Run type checks in CI. The maintainer stopped the local test watch on 2026-12-12 at 04:56 KST. The earlier watch instructions in this page describe the preceding machine policy. [Current handoff](result-refactor-handoff.md)
- Link a page or a repository file by its path relative to the linking page (`../performance/motion-baseline.md`, `../../packages/motions/src/...`), never by a machine path such as `D:/github/...`, which breaks in any other checkout.
- Write no scratch, log or temporary file anywhere in the checkout. `.wiki/` and the gitignored capture folders are the only stores.
- Commit only your own paths with `git commit --only -- <paths>`. While `.git/index.lock` exists, do other work and commit later; never loop on the lock. The lead pushes the accumulated commits for CI (user order 7, 2026-12-10).
- Run full test suites only in CI. Locally run only the affected cases, once per development round, batched, under a `machine-lock.md` slot.
- Develop the whole scope, commit it as one batch, then fix from the CI results of the head the lead pushes. Request a campaign-only CI job from tests-ci; every such job is removed before merge (#5033).
- Put a request to another owner under `## Cross-owner requests` in `issues/dossier.md`; the path owner does it and deletes the line. A verified gap with no issue goes there as a request to triage-wiki, which files it and adds its row.
