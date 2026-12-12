# Capture requests

The inspector URL and the CLI accept the same capture request keys. In a command, write a key as `--<key>`. Quote values with spaces, wildcards or semicolon-separated views in PowerShell.

## Times and views

| Key | What it selects |
| --- | --- |
| `subject` | The film or other subject to draw |
| `at` | One or more exact seconds, separated by commas |
| `from`, `to`, `rate` | Even samples snapped to source frames, five per second by default |
| `events`, `window` | Consecutive source frames around each event, three on either side by default |
| `threshold` | Video cut score for FFmpeg scene detection, 10 by default |
| `views` | A semicolon-separated list of delivery, fixed or named cameras |
| `passes` | Multiple shades drawn with the same camera |

The default view is `film`. A fixed view uses `x,y,z:tx,ty,tz` for the eye and target, with optional `@ortho=<metres per pixel>` or `@up=x,y,z`. A named view such as `front` fits the drawn geometry. Add `@ortho` for an orthographic view, `@focus=<pattern>` for a part or `@flagged` for marked findings. Add `@follow` to fit independently at each second. A subject may also offer views of its own, such as a built set's `station/<space>/<station>` observation stations. Reuse a recorded cell's fixed camera text to repeat its framing.

`side@focus=actor@follow` fits the same right-profile camera as `right` to the selected actor at each sampled second.

## Drawn content

| Key | What it selects |
| --- | --- |
| `parts`, `hide` | Objects and marks by path pattern |
| `shade`, `surface` | Shade such as `clay` or `faces`, and whether to draw surfaces |
| `depth` | The `depth` shade's normalization: `linear` over a fixed metric range (the default) or `relative`, inverse depth stretched to each frame's own minimum and maximum, near bright, as control adapters' depth annotators normalize |
| `pose` | What the `pose` shade draws: `coco18`, the OpenPose COCO-18 keypoints with 21-keypoint hands drawn as DWPose draws them (the default), or `bone-segments`, a white line per bone connection |
| `marks`, `sliver` | Marks by kind and optional `edge` overlay for triangle edges |
| `section` | A world-space section for inspection |
| `xray`, `stroke` | Whether marks draw through surfaces, and their width in pixels |
| `label` | Names of matching objects and marks, with overlapping labels skipped |
| `color` | `pattern=rrggbb` overrides for matching objects and mark kinds |
| `trail`, `reach`, `ticks` | A path pattern, seconds on each side and samples per second |
| `sweep`, `margin` | Each matched unit alone and with neighbours within the margin in metres |
| `grid` | A metre grid on the floor rectangle `x0,z0,x1,z1`, with optional `@step=` and `@y=`, drawn as the `grid`, `grid/axis` and `grid/origin` mark kinds |
| `underlay` | A reference image the subject supplies, as `name:x0,z0,x1,z1` from its top-left to its bottom-right floor corner at the image's own aspect ratio, or as `name@pin=u0,v0,x0,z0@pin=u1,v1,x1,z1`, two image pixels with the floor points they show; either with optional `@y=` and `@opacity=` |
| `pick` | `u:v` points of the still, from its top-left corner, whose ordered surface hits the capture record lists |
| `stages` | Each stage of the subject's build-up, with absent parts hidden; `color` also shades parts by the stage they entered |

`--grid=-4,-3,6,5 --marks=grid,grid/** --label=grid` draws every metre from x = -4 to 6 and z = -3 to 5 on the floor, each line labelled by its coordinate. Neither the grid nor the underlay is ever part of a delivered frame.

`--underlay=plan@pin=120,880,0,0@pin=520,880,5,0` lays the image `plan` with its scale bar's ends, 400 pixels apart, on a 5 m span of the x axis, so the plan's scale is 0.0125 m per pixel. The legend names the resolved scale and turn. A corner rectangle that would stretch the image is refused.

## Still sheets and comparison

| Key | What it controls |
| --- | --- |
| `longest`, `smallest` | Reader's longest edge and minimum cell edge, 1568 and 200 pixels by default |
| `pixels` | Reader's largest sheet area, 1,176,000 pixels (1,568 visual tokens) by default, at least `smallest` squared |
| `reduction` | Area or nearest-pixel reduction into cells |
| `round`, `compare` | The new named round and the earlier round to compare against |
| `tolerance` | Per-channel difference from 0 to 255 that counts as unchanged in a comparison |

## Command options

| Option | What it controls |
| --- | --- |
| `--module` | Subject module for `capture`, `inspect`, `render` or a picked `review` mark |
| `--props` | JSON file passed to the subject module |
| `--pick` | `u:v` points a `review` mark at `--at` asks the current source what lies under |
| `--file` | Encoded video for `capture` or file `review` |
| `--out` | Destination for capture, render or review records and media |
| `--backend` | `gpu` by default or `software` (SwiftShader on the CPU) for a drawn capture and render |
| `--timeout-ms` | Per-call browser timeout for a drawn capture and render, 120000 ms by default |
| `--port` | Inspector server port |
| `--background` | `scene` by default or `transparent` for a straight-alpha render without audio |
| `--url`, `--seconds` | Inspector URL and wall-clock duration for a playback recording |
| `--at`, `--from`, `--to` | A film second or a half-open time range in file review |
| `--mark` | A review receipt to reopen or bind to a new file position |
| `--note` | The reviewer's observation at the selected position |
| `--reviewer`, `--decision`, `--viewed` | The reviewer, decision and observation method for file review |
| `--resume` | Reuse an interrupted drawn capture's proven stills |
| `--world-root` | Seal a drawn capture's root for a retained comparison |
| `--retained`, `--record-sha256` | A complete capture's record and its SHA-256 |
| `--frames`, `--limit` | Retained native frames and the most one lookup returns |
| `--view`, `--pass` | The recorded view and pass of retained stills |
| `--projection-key`, `--video-sha256`, `--stream` | Which retained record |
| `--review-rate`, `--review-frames`, `--decisive` | A native review plan |
| `--checkpoint-dir`, `--checkpoint-identity` | Verified render frames |

For capture, `--module` is required when no `--file` is supplied. `review --file film.mp4 --at 2.5 --note <note> --pick 0.42:0.61 --module src/subjects.ts` draws one `film` cell of the subject at the marked frame into the mark's `pick/` folder and records the hits under each point with the cell's record and its SHA-256. The picks describe the production as it builds now, `current-source`, not proven to be the source of the delivered file. A rebind picks the earlier points again on the new file. The default output is `media/capture/<subject>/` for capture, `media/automovie/<subject>/videos/` for render and `media/automovie/review/` for playback review.

`capture --module <file> --resume` reuses the stills an interrupted capture of the same plan and source proved, draws the rest and prints how many it reused. It needs the production in a git checkout, which proves the source each still was drawn from.

`--world-root <role>=<path>` seals a drawn capture's inputs so a later retained comparison can read the role's root at `path`; `trail` also selects it.

`capture --retained <record> --record-sha256 <hex> --frames <first>:<end> --subject <name>` opens a complete capture's recorded native stills instead of capturing. The end frame is excluded, and one lookup returns at most `--limit` frames, 1 to 256 and 32 by default. `--view` and `--pass` name the recorded view and pass, `film` or `file` and `beauty` by default. A drawn record also needs its exact `--projection-key`, and a decoded one its `--video-sha256` and `--stream` index. It prints one JSON line with each frame's file and SHA-256, and exits 1 when a frame cannot be verified.

`capture --review-rate <n>[/<d>] --review-frames <first>:<last>` prints the native review frames planned at that exact frame rate, both ends included. `--decisive <a>:<b>,...` lists intervals reviewed at every frame. Neither read mode opens a browser, a decoder or the capture folder.

`render --checkpoint-dir <folder> --checkpoint-identity <sha256>` retains the native draw data of every completed frame, guide passes included, so a retry reuses each saved frame after checking its identity and digest. Compute the identity from a manifest of the exact inputs, and use a new folder after changing an input or render host. The render report lists the reused and retained frame indices.

With `render --passes`, guide passes other than `beauty` are drawn at each frame into `controls/` beside the video. A transparent render writes `film.mov` under `media/automovie/<subject>/transparent/` by default. It draws only the beauty pass.

`automovie --help` lists the commands and their options.
