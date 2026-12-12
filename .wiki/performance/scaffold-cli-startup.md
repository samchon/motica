# CLI startup and host costs (`scaffold-cli`)

## Hot path

`packages/cli` is CommonJS. Before this campaign `src/bin.ts` imported `AutoMovieCliCommand`, whose `runCliCommand` imported every command runner. Through them `@automovie/engine` (9,053 non-test source modules, 16 MB of source) loaded on every invocation, `--help`, `--version`, `create` and `add` included. `@automovie/render`, `vite`, `playwright-core` and `ffmpeg-static` were already type-only or loaded through `loadProductionDependency`.

Published installs run `lib/bin.js`; local measurement loops are banned by user order, so every delta comes from the campaign CI job `campaign-cli-startup`.

## Applied

| Change | Source | Commit, issue | Effect |
| --- | --- | --- | --- |
| Per-command `await import()` in `runCliCommand` | Vite 7.3.8 `dist/node/cli.js`: each command action awaits its chunk | 71b264b2fd, #5019 | `help`, `version`, `create`, `add`, `build`, `candidate` load no engine; measured below |
| `module.enableCompileCache()` before the command loads | TypeScript 5.9 `lib/tsc.js` lines 3-5 | 71b264b2fd, #5019 | Second and later runs reuse V8 code for the engine's modules |
| Draw page served by `vite.createServer` (HMR and watch off), one root per page kind, dependencies pre-bundled once into `node_modules/.cache/automovie/draw/.vite` | Vite dependency pre-bundling; `getConfigHash` hashes `root`, `resolve`, plugin names and `optimizeDeps`, not `entries` | bf0af0b92f, 8c08d7051a, #5039 | One-cell capture 35,011 -> 9,067 ms; measured below. On a cold cache in the repository, where render's `#three-addon/*` imports reach `three/examples/jsm` past the scanner, the first page rebundled after loading and answered 504 (`campaign-capture` 48370042192, `gallery`). 8c08d7051a settles the bundles before the page loads, and a local cold-cache `gallery` capture drew 10 of 10 cells (2026-12-10 10:00-10:03) |
| `default` names `lib/index.mjs` in every dual package | nodejs/node#63582 | render, viewer 74670dcd0a; ingest 01728717a0, 53be09d1be (#5040); engine c39a0df988; interface 94fcfc46c0 (#5026); Node range `>=22.23.2` on interface and ingest 828323cba3 | `import` and `require()` share one ES instance; the CommonJS render that required three's CommonJS build (`[THREE_CJS_DEPRECATED]`) is gone |
| One rational polyphase table for every resample rate pair | Crochiere and Rabiner 1983 §3.3; SciPy `resample_poly` | 84082353d4, #5034 | One local run on 20 s of audio: 44.1 to 48 kHz 471 -> 98 ms, 48 to 44.1 kHz 483 -> 93 ms; output bit-identical on the sampled pairs |
| The shared ES build lets Rolldown strip the TypeScript, with no `ttsc()` pass | `@ttsc/unplugin` 0.39.5 README ("Rolldown strips the types itself"); `transformTtsc` replays the whole project's proofs per file | ec56e95302, #5063 | `pnpm run build` 45.5 min -> 694 s on CI (`build` 48434398943); each Rolldown step under 2 s; table below |
| ES builds of `motions`, `archetypes` and `recovery`, so a production's Vite build stops running Rollup's CommonJS plugin over them | Vite 7.3.8 `build.commonjsOptions` applies `@rollup/plugin-commonjs` to every CommonJS dependency | tests-ci e282a8d1f0, #5058 | The e2e production's `automovie build`: 23,391 modules in 29.38 s -> 16,033 modules in 24.58 s (`e2e` 48434399122 on 1a50d7719b) |

## Workspace build cost (#5063)

`pnpm run build` took 45.5 minutes in `e2e` run 48370041917 (983fa57fc1, 18:56:36 to 19:42:02 UTC). Rolldown reported its `ttsc-unplugin transform` callbacks as 100% of each ES build:

| Package | Files | Rolldown step |
| --- | ---: | ---: |
| engine | 8,704 | 1,144 s |
| interface | 4,594 | 556 s |
| render | 1,982 | 292 s |
| viewer | 124 | 67 s |
| ingest | 81 | 55 s |

The per-file cost grows with the project (ingest 0.68 s per file, interface 0.12 s), because `transformTtsc` compiles the project once and then replays its source, project and dependency proofs for every file Rolldown requests. The pass changed no output: no package declares a ttsc transform plugin, `@ttsc/lint` only checks, and `transformTtsc` returns `undefined` for source it leaves unchanged. #5058's ES builds of `motions` (11,693 files), `archetypes` (4,789) and `recovery` (291) would have paid the same step, `motions` alone about 34 minutes if the engine's cost scales with the square of the file count.

After ec56e95302 and tests-ci's e282a8d1f0 (which removed `@ttsc/unplugin` and added the three ES builds), `build` run 48434398943 on 1a50d7719b ran `pnpm run build` in 694 s, against 45.5 minutes, with eight ES builds instead of five. Rolldown's own times:

| Package | Before (983fa57fc1) | After (1a50d7719b) |
| --- | ---: | ---: |
| engine | 1,144 s | 1.58 s |
| interface | 556 s | 382.61 ms |
| render | 292 s | 359.39 ms |
| viewer | 67 s | 33.14 ms |
| ingest | 55 s | 150.83 ms |
| recovery | none | 107.80 ms |
| archetypes | none | 1.25 s |
| motions | none | 1.99 s |

`build` 48471870056 on 9088fc796e is the first CI build of the per-entry layout (#5069, 0568a08d13). Its Rolldown steps, one sample each: interface 2.81 ms, engine 766.22 ms, recovery 71.89 ms, ingest 13.41 ms, render 122.74 ms, viewer 16.22 ms and archetypes 319.48 ms, each below its per-file time above. `motions` failed its TypeScript build before Rolldown ran, on motion owners' type errors (`AutoMovieMotionHumanWorkout.ts:241`, `prepareSupportWalk.ts:92`, `HUMAN_STYLE_MANNER.ts:112`), so it has no bundle time yet.

## Downstream re-check (goal 2)

Each workspace package's `main` is `src/index.ts`. A downstream package's `ttsc` therefore resolves `@automovie/engine` and its other workspace dependencies to their TypeScript sources. It checks them again inside its own program, and `@ttsc/lint` lints them too: it lints the project's roots and every imported TypeScript source that is not a declaration file (`@ttsc/lint` 0.39.5, `linthost/host.go` lines 782-791 and 968-973). In `build` 48485366812 (8f263bb624), the per-package spans of `pnpm run build`, from its log's step timestamps (UTC), one sample each:

| Package | Dependencies it re-checks | Span |
| --- | --- | ---: |
| interface | none | 06:12:23-06:12:56, 33 s |
| engine | interface | to 06:13:58, 62 s |
| ingest | engine, interface | 06:13:58-06:15:37, 99 s |
| recovery | engine, interface | 06:13:58-06:15:41.9, 103.6 s |
| render | engine, ingest, interface | to 06:17:00, 83 s |
| viewer | render and its dependencies | 06:17:00-06:19:20.6, 140 s |
| cli | engine, ingest, interface, render, template | 06:17:00-06:19:26, 146 s (ended on #4982's lint error) |

`motions` and `archetypes` never started in that run: the recursive build stopped at the cli's failure.

Since dd76f64010, the cli and ingest builds run `ttsc -p tsconfig.build.json`. That file extends the package's `tsconfig.json` and maps each workspace dependency to its built `lib/index.d.ts` through `paths`. `pnpm -r build` builds dependencies first, so the declarations exist. `paths` changes only resolution, never the emitted specifiers. A declaration file is neither linted nor, under `skipLibCheck`, checked, and `rootDir` ignores it since it emits nothing. No lint coverage is lost: each dependency's own build lints its source with its own `lint.config.ts`. The shared watch (`test/tsconfig.json`), Vitest and `ttsx` still read the sources, so a source edit is still checked across packages. No source under `engine`, `interface`, `render`, `ingest` or `template` carries `@internal`, so `stripInternal` removes nothing either package reads. A lone `pnpm --filter automovie build` now needs its dependencies built first (`pnpm --filter automovie... build`). No workflow or script runs one: the root `build` is `pnpm --filter=./packages/** -r build`.

scaffold-cli's other two builds carry no such cost. interface has no workspace dependency. template's source imports no workspace package: its one `@automovie/evidence` mention, `createScaffold.ts:102`, is text it writes into a production. Its build, `prepare` included, took 14 s in the same run (06:12:46.5-06:13:00.8), beside interface's and off the cli's critical path.

After dd76f64010: `build` 48502173667 on 746af2276d (pushed 17:09:34 KST). One sample per package, from the same step timestamps, read at 17:22. That run missed the `ttsc-build-` cache, since d72bf1e541's lockfile changed its key ("Cache not found"), while 48485366812 hit it. Its first `ttsc` builds therefore paid the cold start: interface took 145.4 s (08:11:14.9-08:13:40.4) and evidence 137.9 s. The packages that started later are comparable:

| Package | Before (48485366812) | After (48502173667) |
| --- | ---: | ---: |
| engine | 62 s | 34.7 s (08:13:40.4-08:14:15.1) |
| ingest | 99 s | 15.1 s (08:14:15.1-08:14:30.2) |
| recovery | 103.6 s | 55.6 s (08:14:15.1-08:15:10.6) |
| render | 83 s | 61.0 s (08:14:30.2-08:15:31.1) |
| viewer | 140 s | 59.9 s (08:15:31.1-08:16:31.0) |
| cli | 146 s (ended on the lint error) | 15.9 s (08:15:31.1-08:15:47.0), lint and types passed |
| archetypes | not started | 132.7 s (08:16:31.0-08:18:43.8) |
| human | not started | 179.3 s (08:16:31.0-08:19:30.3) |
| motions | not started | 121.3 s to its failure (08:19:30.3-08:21:31.6) on motion owners' type and lint errors |

The two packages that read built declarations fell by 85 % (ingest) and 89 % (cli). The others changed nothing in their build configuration and fell by 26-57 %: render 26.5 %, engine 44.0 %, recovery 46.3 % and viewer 57.2 %. That bounds this runner's variation between the two runs. So the cli and ingest gain is the mapping's, not the runner's. Other owners' packages still re-check their dependencies' sources: engine re-checks interface; recovery and render re-check engine and interface, and render ingest too; viewer re-checks render, engine and interface; archetypes re-checks engine and interface, plus render through its checkout-only `src/executable/subjects.ts`; motions re-checks engine and interface, plus archetypes, human, render and viewer through `src/executable/`; and human re-checks recovery, render, viewer, engine and interface. Each build program includes `src/executable/`, since `config/tsconfig.json` excludes only tests and `src/internal/test/`. The same `tsconfig.build.json` is offered to their owners (dossier line of 17:23). motion-visual took it for archetypes in 861656ddd0, mapping engine, interface, render and ingest (dossier reply of 17:25; unverified and unpushed when read at 17:39). The next CI `build` gives archetypes' after-span. motion-core took it at 17:57 in f6f0761d38 (unverified, unpushed). engine maps interface. motions maps archetypes, engine, human, interface and render, plus the cli (`automovie`, which `src/executable/motionCapture.ts` imports) and the ingest and template that the render and cli declarations import. So motions' build now reads the cli's built declarations, and the cli builds first, since it depends on no motions code. render-perf took it at 17:33 in c2c307104c for recovery (engine, interface), render (engine, ingest, interface) and viewer (render plus the engine, ingest and interface its declarations import).

`build` 48512320334 on cf983df729 (pushed 18:13:22 KST) is the first build with every adoption. It hit the `ttsc-build-` cache, as 48485366812 did. One sample per package, from the step timestamps, read at 18:21:

| Package | 48485366812 | 48502173667 (cold cache) | 48512320334 |
| --- | ---: | ---: | ---: |
| interface (unchanged) | 33 s | 145.4 s | 25.6 s (09:14:04.2-09:14:29.8) |
| template (unchanged) | 14 s | not read | 11.8 s (09:14:21.8-09:14:33.6) |
| engine | 62 s | 34.7 s | 30.7 s (09:14:29.8-09:15:00.5) |
| ingest | 99 s | 15.1 s | 14.0 s (09:15:00.5-09:15:14.5) |
| recovery | 103.6 s | 55.6 s | 14.8 s (09:15:00.5-09:15:15.3) |
| render | 83 s | 61.0 s | 15.1 s (09:15:14.5-09:15:29.6) |
| viewer | 140 s | 59.9 s | 14.7 s (09:15:29.6-09:15:44.3) |
| cli | 146 s (lint error) | 15.9 s | 14.5 s (09:15:29.6-09:15:44.1) |
| archetypes | not started | 132.7 s | 31.3 s (09:15:44.3-09:16:15.5) |
| human (unchanged) | not started | 179.3 s | 95.9 s (09:15:44.3-09:17:20.2) |
| motions | not started | 121.3 s to its failure | 29.8 s to its failure (09:17:20.2-09:17:50.0) |

Between the two warm-cache runs, the packages whose build configuration did not change fell by 16-22 %: template 15.7 % and interface 22.4 %. The mapped packages fell by 50-90 %: engine 50.5 %, render 81.8 %, ingest 85.9 %, recovery 85.7 %, viewer 89.5 % and cli 90.1 %. The recursive build ran from 09:14:04.2 to motions' failure at 09:17:50.0, 3 min 46 s. human now has the longest span. It still re-checks recovery, render, viewer, engine and interface from source, and motions starts only when human is done, so about 65 s of the critical path after archetypes is human's. `packages/human/**` is excluded from this campaign (dossier routing), so its configuration is the user's decision, reported to the lead.

## ES layout (#5069)

The shared config emitted one `.mjs` per source module (`preserveModules`), though each package's `exports` name only its entries: `.` for seven packages, and `.` with eleven subpaths for `archetypes`. A production's Vite build, its dev server's pre-bundle and Node's `require(esm)` then resolve every module the entries reach as a file of its own. Both layouts built locally with Rolldown 1.3.1 from a `git archive` of b9fd77393c, outside the checkout, between the 10:54 and 11:02 clock readings; one build each on the shared machine, so the times are single samples:

| Package | Per file: `.mjs` files | empty | bytes | Rolldown ms | Per entry: `.mjs` files | bytes | Rolldown ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| interface | 4,579 | 4,579 | 0 | 4,798 | 1 | 0 | 8 |
| engine | 8,711 | 1,831 | 9,447,276 | 21,206 | 1 | 7,464,613 | 4,756 |
| ingest | 80 | 5 | 133,194 | 300 | 1 | 117,223 | 164 |
| render | 1,966 | 525 | 2,120,741 | 7,169 | 1 | 1,767,398 | 1,526 |
| viewer | 123 | 23 | 169,234 | 240 | 1 | 147,629 | 576 |
| archetypes | 4,789 | 845 | 4,505,333 | 12,107 | 40 | 3,375,318 | 7,080 |
| motions | 11,702 | 3,248 | 12,975,053 | 58,615 | 1 | 9,056,116 | 9,830 |
| recovery | 291 | 15 | 965,576 | 654 | 1 | 867,772 | 718 |

The Rolldown columns are `rolldown.build`'s wall time in one Node process on this Windows machine, writing included. CI's Linux `build` 48434398943 reported `motions`' per-file step as 1.99 s, and the gap suggests the local 58.6 s is dominated by writing its 11,702 `.mjs` files and their source maps on this machine (inferred, not measured apart); build time is not this change's acceptance, and the bundle's own CI step time comes from the first `build` on it. `archetypes`' 40 files are its 12 entries and the chunks they share, so a class keeps one identity across its subpaths. three.js builds its published ES entries the same way, five entries of one Rollup run sharing `three.core.js` (`utils/build/rollup.config.js`, MIT, 55ac1a2). A first run of the import and Vite phases was stopped by the harness's 30-minute background limit before printing. The second pass never ran locally: its 12:18 slot yielded to motion-visual, and user order 11 stopped the work at 12:59. On this machine it would need a scratch script, which the campaign forbids, so its acceptance moved to CI (2026-12-10 14:48, scaffold-cli's request to tests-ci in the dossier). A `campaign-cli-startup` step imports each of the 19 published `.mjs` entries and requires its sibling `.js`, and compares their sorted export names. `e2e`'s production build gives the module count, which must stay below the per-file layout's 16,015.

The local method, kept for research. Extract a `git archive` of each package's `src` and `package.json` outside the checkout. For each layout, make an install tree `<layout>/node_modules`: link (as a junction) every third-party dependency and peer to the copy the workspace resolves for that package, and write each SDK package as `node_modules/@automovie/<package>`, a `package.json` with the manifest's name, version, `"type": "commonjs"`, `imports` and `publishConfig.exports` as `exports`, beside the `lib/` that Rolldown 1.3.1 (`rolldown.build`, run from the package's archive folder) writes: HEAD's per-file options (`preserveModules`, `preserveModulesRoot: "src"`, every `src/**/*.{ts,tsx}` but tests and `src/internal/test/`) for one layout, the branch's `config/rolldown.config.ts` for the other. The file counts above come from this step. The second pass, replaced by the CI step above: for each published entry (19: `.` of eight packages and `archetypes`' eleven subpaths) and each layout, import it once, from the layout's folder, in a fresh Node process with the compile cache off (`NODE_DISABLE_COMPILE_CACHE=1`), and record the sorted export names' SHA-256 and the import time; the names must be equal per entry. Then, per layout, `vite.build` one consumer module that imports every runtime entry (all but `@automovie/interface`) with `resolve.dedupe: ["three"]`, counting the modules it transforms, and run one cold `vite.optimizeDeps(config, true)` with `optimizeDeps.include` naming the same entries and a fresh `cacheDir`, timing each. Use the workspace's Vite 7.3.8 (`packages/cli/node_modules/vite`).

## Measurements

`campaign-cli-startup` run 48370041880 (head 983fa57fc1, SwiftShader, ubuntu runner), the first complete run. The installed CLI's medians, merge base against head:

| Command | Cold base | Cold head | Warm base | Warm head |
| --- | ---: | ---: | ---: | ---: |
| `--version` | 1,511.9 ms | 63.2 ms | 858.2 ms | 50.5 ms |
| `--help` | 1,515.1 ms | 66.3 ms | 857.2 ms | 50.4 ms |
| `create` | 1,536.5 ms | 94.5 ms | 871.4 ms | 79.9 ms |

In the generated production, `capture --subject starter --at 1` took 9,067 ms wall (35,011 ms before #5039, run 48321956226 on 199dbcba28). Its phases (`AUTOMOVIE_CAPTURE_TIMING=1`): command load 482 ms, Vite server 50 ms, Chromium launch 362 ms, page navigation 5,419 ms (the first navigation pre-bundles the page's dependencies), one beauty draw 441 ms. `render` of 450 frames took 151,408 ms wall (180,185 ms before), 333 ms per frame; its draw loop is render-perf's #4982.

Run 48434399042 on 1a50d7719b (after the ES builds of #5058 and #5063) measured the same commands:

| Command | Cold base | Cold head | Warm base | Warm head |
| --- | ---: | ---: | ---: | ---: |
| `--version` | 1,857.0 ms | 58.4 ms | 938.0 ms | 45.5 ms |
| `--help` | 1,863.4 ms | 57.9 ms | 950.8 ms | 45.4 ms |
| `create` | 1,889.0 ms | 85.7 ms | 955.6 ms | 72.0 ms |

`capture --subject starter --at 1` took 7,458 ms wall: command load 465 ms, Vite server 39 ms, Chromium launch 1,391 ms, page navigation 2,797 ms and one beauty draw 324 ms. `render` of 450 frames took 123,036 ms wall (121,431 ms of progress, 270 ms per frame). The production's `pnpm run dev` page reached its `#root canvas` 4,610 ms after the dev server started, which was ready in 130 ms.

Run 48455450336 on ae1f44c458 (base and head both slower on that runner, so compare within the run):

| Command | Cold base | Cold head | Warm base | Warm head |
| --- | ---: | ---: | ---: | ---: |
| `--version` | 2,390.0 ms | 73.7 ms | 1,292.4 ms | 58.9 ms |
| `--help` | 2,385.6 ms | 71.5 ms | 1,290.0 ms | 60.5 ms |
| `create` | 2,404.0 ms | 111.9 ms | 1,316.9 ms | 95.5 ms |

`capture --subject starter --at 1` took 6,643 ms from the command's start: command load 614 ms, Vite server 4,084 ms (it now settles the page's dependency bundles before Chromium loads it, 8c08d7051a), Chromium launch 323 ms, navigation 560 ms and one beauty draw 401 ms. `render` of 450 frames took 101.8 s from `render: mount` to `render: publish` (83.6 s in 48447809859; one sample each). The `dev` page reached its `#root canvas` in 5,551 ms. The step that counts the SDK builds `automovie test` loads exits 1 by design, since the starter ships no `test/features` case and an empty suite never passes; it runs under `continue-on-error` for its counts.

Run 48434399042 held #5026's acceptance: under `NODE_DEBUG=module`, `automovie test` loaded the engine's `lib/index.mjs` (2 lines) and no `lib/index.js`. Interface appears in neither form: no `require()` reached it, and `NODE_DEBUG=module` traces only the CommonJS loader (the engine's `.mjs` shows because the CommonJS CLI requires it), so whatever imported interface did so through the ES loader. No CommonJS copy of either package loaded.

The production's own `automovie build` in that run's `e2e` (48370041917): 23,346 modules transformed, built in 28.51 s; 23,391 modules in 29.38 s on e2e run 48323457390 before. After tests-ci's e282a8d1f0 gave `motions`, `archetypes` and `recovery` ES builds (#5058), `e2e` 48434399122 on 1a50d7719b transformed 16,033 modules and built in 24.58 s: 7,358 fewer modules (31 %) and 4.8 s (16 %) less. Master's last `e2e` (47877262949, ee3ae020d0) built 22,564 modules in 33.73 s. That run failed after the build, in `test_sdk_motion_compose` (#5018, motion-core's foot-slip verdict). The per-file layout's last builds, the baseline for #5069: `e2e` 48452217934 on b9fd77393c transformed 16,015 modules in 24.86 s, and 48455450256 on ae1f44c458 the same 16,015 in 20.59 s; both failed after the build at #5018.

## Unit-suite cost (observation, tests-ci's config)

In `test-run` 48485366953, Vitest timed the ingest suite (34 files, 204 tests) at 106.18 s: transform 91 %, import 8 %, tests 1 %. The cli suite (107 files, 391 tests) took 117.43 s: transform 84 %, import 9 %, tests 7 %. template's took 1.59 s. `config/vitest.config.ts` inlines every `@automovie/*` package (`server.deps.inline`), and ingest imports engine's barrel (`AutoMovieEngineText`, `Math`, `Sound`, `CanonicalJson`). Each package's suite therefore transforms engine's whole source tree through Vite before its tests run. Pre-bundling engine through Vitest's dependency optimizer would cut that, but a cache keyed on the lockfile would then serve a stale engine after an engine source edit. The trade is tests-ci's to weigh (sent 17:33), and no change is made here.

## Open

- #5058: `human` is excluded and stays CommonJS, so a production's build keeps `strictRequires` for it. The issue closes once `build` and `e2e` pass on one head.
- #4982 host side: the CLI's frame transport (`internal/page/createFrameTransport.ts`) stores each upload under its transfer id until `take` or `discard`, and render's `drawSessionCall` names each id `<session>-<sequence>`, so overlapping uploads of frames N and N+1 need no host change. Both ends of the per-frame protocol are render's. The render report's `progress` assumed one operation at a time; with frames drawn ahead it names the oldest request still waiting (audit round 6). The render checkpoint wrapper assumed the same and probed each frame's file before passing the frame on. Under the lookahead, frames then reached the page out of order, a resume could open two draw sessions and leave one open, and receipts listed frames in completion order. 0137712496 lists the kept frames once at open and shares one pending open (audit round 7). `campaign-cli-startup` 48447809859 (066af25daa) rendered the starter's 450 frames in 83.6 s from `render: mount` to `render: publish`, against 149.9 s in 48370041880 (983fa57fc1), per render-perf's #4982 row.
- #5069: the config is 0568a08d13. `build` 48471870056 bundled seven of eight packages (above), and `motions` waits on its owners' type errors. tests-ci committed the requested `campaign-cli-startup` steps in 038f45a667: the export-name comparison, and the `NODE_DEBUG=module,esm` run of `--version`, `--help` and `create`. It removed `tinyglobby` from `config/package.json`, the catalog and the lockfile in d72bf1e541. Both were pushed in 746af2276d (17:09:34), whose runs were in progress at 17:11. Still open: those steps passing, and `e2e`'s module count.
- Goal 2, found at 17:51 by reading the start-up path again: every command, `--version` and `--help` included, loaded `@automovie/template` and, through its `renderScaffoldWorkspace` and `completeScaffoldWorkspace`, `yaml` 2.9.0 (74 CommonJS modules in `dist/`). `bin.ts` imports `AutoMovieCliCommand`, whose `readCliArguments` imports `readScaffoldAddArguments` eagerly. That reader needs template only for `AutoMovieTemplateScaffold.assertProjectName` on `add`'s directory segment, and the public `IAutoMovieAddCommand.directory` promises "One portable directory segment without surrounding spaces", so the check stays at parse time. The other value imports of template on that path are type-only (`renderScaffoldNextSteps.ts`, `AutoMovieCliScaffold.ts`), and the config sets no `verbatimModuleSyntax`, so TypeScript erases them. The cost sits in template: a package that checks a name loaded the YAML library its other two functions use. So (18:25) those two functions require `yaml` at their first call, annotated `typeof import("yaml")`. `yaml` is plain CommonJS. Published template is CommonJS, ttsx runs it as CommonJS, and Vitest 5.1.2 injects `require` with `__dirname` into every module it runs (`injectCjsGlobals`, on by default: `vitest/dist/module-evaluator.js:232-233`). template's `SCAFFOLD_PACKAGE_ROOT.ts` already relies on that `__dirname`. No website or ES build imports template. A cli `require` of template's TypeScript source would not work under Vitest, since Node cannot strip its runtime `namespace`, so the cut belongs at `yaml`, not at template. Acceptance: tests-ci's `NODE_DEBUG=module,esm` step reports no `/node_modules/yaml/` line for `--version` or `--help` (requested at 18:25). It runs only on a head whose "Build head" passes; on 746af2276d and cf983df729 that step stops at motions.
- #5075: measured at 12:35 on Node 22.21.0 with Vite 7.3.8, a held port and an empty root: after `createServer` and a failed `listen`, the process kept `FSEventWrap, FSEventWrap, ProcessWrap` (chokidar's watchers and the esbuild service) and so never exits; after `server.close()` it kept nothing.
