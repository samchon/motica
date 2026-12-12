/** The `automovie --help` text: commands, usage lines and options. */
export const CLI_USAGE: string = `automovie: scaffold an AutoMovie project, and capture, render and review it

Usage:
  npx automovie create <directory> [--workspace] [--name <name>] [--force]
  pnpm automovie add <shorts|series>/<name> [--name <name>] [--force]
  automovie capture --module <file> [--props <json>] [--backend gpu|software] [--timeout-ms <ms>]
                    [--out <dir>] [--resume] [--world-root <role>=<path>] [<request>]
  automovie capture --file <video> [--out <dir>] [<request>]
  automovie capture --retained <record> --record-sha256 <hex> --frames <first>:<end> --subject <name>
                    (--projection-key <key> | --video-sha256 <hex> --stream <n>) [--view <v>] [--pass <p>] [--limit <n>]
  automovie capture --review-rate <n>[/<d>] --review-frames <first>:<last> [--decisive <a>:<b>,...]
  automovie inspect --module <file> [--props <json>] [--port <n>] [<request>]
  automovie check [--module <file>] [--subject <id>] [--only <check>] [--run] [--require <stage>] [--json]
  automovie render --module <file> [--subject <name>] [--passes <passes>] [--props <json>] [--out <dir>]
                   [--backend gpu|software] [--timeout-ms <ms>] [--background scene|transparent]
                   [--checkpoint-dir <dir> --checkpoint-identity <sha256>]
  automovie render --draft --module <file> [--subject <name>] [--from <s>] [--to <s>]
                   [--fps <rate>] [--size <width>x<height>] [--slow-motion <speed>] [--overlay]
                   [--props <json>] [--out <dir>] [--backend gpu|software] [--timeout-ms <ms>]
                   [--views <view>] [<inspection request>]
  automovie review --url <inspector address> --seconds <s> [--out <dir>]
  automovie review --file <video> (--at <s> | --from <s> --to <s>) --note <text>
                   [--reviewer <name> --decision <decision> --viewed <how>]
                   [--pick <u>:<v>,... --module <file> [--props <json>]] [--out <dir>]
  automovie review --mark <review.json> [--file <video>] [--out <dir>]
  automovie review --mark <review.json> --file <video> (--at <s> | --from <s> --to <s>) [--note <text>]
                   [--reviewer <name> --decision <decision> --viewed <how>]
                   [--pick <u>:<v>,...] [--module <file> [--props <json>]] [--out <dir>]
  automovie physics <input-module.ts> <output.amphys> [maximum-bytes]
  automovie motion-take save <source-module> <new-artifact> <output-seconds> [entry] [before|after]
  automovie motion-take open <source-module> <artifact>
  automovie motion-take branch <branch-source-module> <new-artifact>
  automovie candidate <open|present|request|complete|rate> [options]
  automovie test [--include <term...>] [--exclude <term...>]
  automovie build

Commands:
  create          A single production, or with --workspace a pnpm workspace
                  root for movies/shorts, movies/series and packages.
  add             From a workspace root, a production at movies/<family>/<name>:
                  shorts run brief -> screenplay, series the long route.
  capture         In a production, draw the subjects a module offers in headless
                  Chromium, or take a video file's own frames, into stills,
                  contact sheets and record.json. Needs @automovie/render in
                  the production, with vite and playwright-core to draw a
                  subject and FFmpeg for --file. --retained reads a finished
                  capture's stills and --review-rate plans review frames; both
                  draw nothing.
  inspect         In a production or package, serve the inspector page over the
                  subjects a module offers and print its address, whose query
                  is the request. Needs @automovie/render, @automovie/viewer,
                  react, react-dom and vite there; Ctrl+C stops it.
  check           Read selected production observations or run their declared
                  checks. --require gates an adopted stage.
  render          In a production, draw every frame of one subject through the
                  draw page in headless Chromium and encode film.mp4 with
                  render-report.json. Needs what a drawn capture needs, and
                  FFmpeg. With --draft, encode a review interval and camera
                  into draft.mp4.
  review          Record real-time playback of the running inspector page as a
                  video with playback.json. With --file or --mark, mark an
                  instant or span of a rendered film in review.json, or reopen
                  a mark. Every form needs @automovie/render in the production;
                  recording also needs playwright-core and Playwright's ffmpeg
                  (npx playwright-core install ffmpeg), reopening FFmpeg, and a
                  pick what a drawn capture needs.
  physics         Precompute a playback archive from a production input module.
  motion-take     Save, open or branch a source-bound motion take.
  candidate       Record or summarize a production's first delivery candidates.
                  Run alone, it prints its forms and options.
  test            In a production, run the exported test_ functions of
                  test/features/**/test_*.ts; --include and --exclude select
                  files by basename substring.
  build           In a production, bundle its page with its own Vite and
                  vite.config.ts, adding the SDK's bundling options (ES2022,
                  strictRequires). Needs vite in the production.

Options:
  --workspace     Create a pnpm workspace root instead of a single production.
  --name          Package name. Defaults to the name in the target's
                  package.json; else create asks for one when the target is
                  the current directory, and otherwise uses the directory name.
  --force         Install into a non-empty directory. Replaces AutoMovie's
                  AGENTS.md and .agents/, writes missing files and keeps
                  every other existing file.
  --module        capture, inspect, render: the module whose subjects(props)
                  the page draws. check: the module whose default export
                  lists the check targets; default src/executable/check.ts.
                  review: the module a pick is drawn from; a rebound mark
                  keeps its earlier module when omitted.
  --port          inspect: the port to serve on; default a free port.
  --subject       check: a target the check module defines, repeatable;
                  needed when it defines more than one. capture, inspect,
                  render: see <request>.
  --only          check: limit the selection to the named check IDs,
                  repeatable.
  --run           check: execute selected measurements or validations and
                  refresh configured captures. Without it, check reads the
                  evidence already recorded.
  --require       check: gate a stage: also evaluate each selected target's
                  checks the stage requires, and exit 1 unless every one
                  passed. --only limits what runs, not the gate.
  --json          check: print the report as JSON.
  --props         capture --module, inspect, render, review: a JSON file the
                  module's subjects(props) is called with; default null.
  --pick          review, with --file and one --at: points u:v, comma
                  separated, as fractions of the picture from its top-left
                  corner; the mark records what lies under them, drawn from the
                  production as it builds now. A mark rebound to a new time
                  picks its earlier points again.
  --file          capture: an encoded video file instead of a subject.
                  review: the rendered film a new or rebound mark observes,
                  beside its render-report.json; reopening a mark, the same
                  film where it now lies.
  --backend       capture --module, render: gpu (the host graphics driver, the
                  default) or software (SwiftShader on the CPU, for a machine
                  without a GPU or output that must not vary by machine).
  --timeout-ms    capture --module, render: budget per browser navigation,
                  subject preparation or draw call (default 120000 ms).
  --resume        capture --module: reuse the stills an interrupted capture of
                  the same plan and source proved; draw the rest.
  --world-root    capture --module: <role>=<path>, the inspection path of a
                  root node whose first name is its entity; the record seals
                  it under the role, such as hero, to compare it across takes.
  --retained      capture: instead of capturing, read the stills a finished
                  capture record kept for its --subject over --frames and print
                  them as one JSON line; exit 1 when one is unavailable.
  --record-sha256 capture --retained: the record's expected SHA-256.
  --frames        capture --retained: <first>:<end>, the native frames from
                  <first> up to but not including <end>.
  --limit         capture --retained: the most frames printed, 1 to 256
                  (default 32).
  --view          capture --retained: the recorded view (default film for a
                  drawn record, file for a video file's).
  --pass          capture --retained: the recorded pass (default beauty).
  --projection-key
                  capture --retained: a drawn record's camera, by its
                  projection key.
  --video-sha256  capture --retained: with --stream, a video file's record, by
                  the expected SHA-256 of the video.
  --stream        capture --retained: the index of the video stream the record
                  decoded.
  --review-rate   capture: instead of capturing, plan the review frames of a
                  source of <n> or <n>/<d> frames per second over
                  --review-frames and print them as one JSON line: frames at
                  most 0.1 s apart, keeping both ends and every --decisive
                  frame; a slower source keeps every frame and says so.
  --review-frames capture --review-rate: <first>:<last>, the native frames,
                  both ends included.
  --decisive      capture --review-rate: <a>:<b>,..., native intervals, both
                  ends included, whose every frame is kept.
  --background    render: scene (the default) draws the film; transparent
                  draws the beauty layer alone with straight alpha, without
                  --passes.
  --checkpoint-dir
                  render: with --checkpoint-identity, the folder that keeps
                  each drawn frame. A later render of the same inputs reuses
                  the frames it verifies there and draws the rest; a render
                  of other inputs refuses the folder.
  --checkpoint-identity
                  render: with --checkpoint-dir, the lowercase SHA-256 of a
                  manifest of the exact source, dependencies, props, assets
                  and browser installation.
  --draft         render: output a bounded review clip through a film or
                  inspection camera, in clay shade by default.
  --fps           render --draft: source samples per second, default 15.
  --size          render --draft: even pixel <width>x<height>, default 480x270.
  --slow-motion   render --draft: playback speed above zero and at most one;
                  0.2 stretches two seconds of source samples to ten seconds.
  --overlay       render --draft: draw the diagnostic witness cubes.
  --views         render --draft: one camera in the capture request grammar.
                  capture, inspect: see <request>.
  --out           capture: the folder; default media/capture/<subject>.
                  render: default media/automovie/<subject>/videos.
                  render --draft: default media/automovie/<subject>/previews.
                  review: default media/automovie/review for a recording, and a
                  new media/automovie/review/<id> folder for each mark or
                  reopened mark.
  --url           review: the running inspector page's address.
  --seconds       review: wall-clock seconds of inspector playback recorded.
  --at            review: the instant, in film seconds, a new or rebound mark
                  observes; excludes --from and --to. capture, inspect: see
                  <request>.
  --from          review: with --to, the start of the span, in film seconds, a
                  new or rebound mark observes. capture, inspect: see
                  <request>. render --draft: first source second, default 0.
  --to            review: with --from, the end of that span, above --from.
                  capture, inspect: see <request>. render --draft: exclusive
                  end, default the subject's duration.
  --note          review: what a new mark records; a rebound mark keeps its
                  note when omitted.
  --mark          review: reopen a mark over its exact source bytes, or rebind
                  it with --file and a new time.
  --reviewer      review: the reviewer whose decision a new or rebound mark
                  records, with --decision and --viewed.
  --decision      review: accepted or needs-repair, with --reviewer and
                  --viewed.
  --viewed        review: how the reviewer judged it, with --reviewer and
                  --decision: still at one --at, or playback or listening over
                  --from and --to.
  <request>       capture, inspect: --subject, --at, --from, --to, --rate,
                  --events, --views, --passes, --marks, --label, --round,
                  --compare and every other key of the capture request
                  grammar; render takes --subject, the subject rendered
                  (default the only one), and --passes, the control channels
                  drawn beside the film at every frame.
  <inspection request>
                  render --draft: --grid, --trail, --marks, --shade, --hide,
                  --parts, --xray and the rest of the inspection grammar.
  -h, --help      Show this help, alone or as the only token after a command.
  -v, --version   Print the version as a standalone request.
`;
