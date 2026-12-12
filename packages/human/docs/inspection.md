# Human inspection selectors

Inspect the body in the checkout with the [commands](#commands). Use [capture request keys](../../render/docs/capture-requests.md) to select, frame and mark parts.

## Commands

The checkout's Human subject module is `src/executable/subjects.ts`. From `packages/human`, run `pnpm inspect --subject f1` to open it in the inspector. The F1 source is a checkout-only visual debugging subject. The published Human package excludes the capture entry and fitted source. For stills, install Chromium once from the checkout root with `pnpm exec playwright-core install chromium-headless-shell`.

Capture builds the full mesh before drawing. From `packages/human`, give it a ten-minute per-call budget.

```powershell
pnpm capture --subject f1 --at 0 --timeout-ms 600000
```

## Inspecting speech

`f1@viseme-matrix` runs at 24 fps. Frames 0–59 show `sil` and the fourteen spoken visemes. Each appears from the front, front-right, right and below, in that order. Frames 60–107 show the two-second coarticulated phrase. Frames 108–111 show the jaw at its opening limit from the same four views.

Inspect `human.viseme` on the front stills for tongue containment, distance from the intended contact and lip separation on `PP`.

## Reusing a prepared skin

Posed subjects share a prepared skin when the realized mesh, named segment frames, options and source data match. The CLI stores each archive in `node_modules/.cache/automovie/human-skin/v<version>/<sha256-hex>` under the package root. The limit is one GiB per archive. Read only local archives you trust. The SHA-256 trailer detects accidental damage.

The bare `f1` subject displays the static construction. To measure reuse, run the same posed capture twice from `packages/human`.

```powershell
pnpm capture --subject f1@contact-matrix --at 0 --timeout-ms 1200000
```

Read the `human.skin.cache` line on standard error or in the inspector's browser console. A `stored` run prepares once. A `hit` reports zero `prepareCalls` and `prepareMs`. Both report `hashMs`, archive `bytes` and `totalMs` from hashing through loading or saving. Realizing the mesh precedes this measurement. A refused archive triggers fresh preparation.

If the final line is missing, check the last `human.skin.stage` entry. Each cache phase reports elapsed milliseconds at its start. During preparation each completed stage reports its own duration in milliseconds.

Compare runs with the same `identity`. In the contact capture, also inspect `human.self-contact.cost` for the instance's `bindPreparations`, `anatomyGenerations` and `poseUpdates`.

To inspect an archive with a safetensors reader, verify the last 32 bytes against the SHA-256 digest of the preceding bytes and pass only those preceding bytes to the reader. The header metadata gives the version, identity and serialized skin description. Each tensor name in the description points to one typed array.

When a change alters preparation output or its encoding, bump `PREPARED_SKIN_VERSION` and record the new synthetic archive digest in `encodeHumanSkin.test.ts`.

## Subject and part paths

Use `f1` for the default person or `<person>@<pose>` when the subject defines another pose.

| Path | What it selects |
| --- | --- |
| `f1` | The whole person |
| `f1/body` | The sewn skin, including its joined limbs, digits, ears and nose |
| `f1/<family>` | A family's construction curves, and its surface when it has a separate piece |
| `f1/<family>.mirror` | The reflected family's curves or piece |
| `f1/<family>/section/<k>` | Section ring at authored knot `k` |
| `f1/<family>/guide/<q>` | Guide rail at quarter phase `q` from 0 to 3 |
| `f1/<family>/axis` | The line through the ring centres |
| `f1/probe/<name>` | A probe such as `legs` or `finger.index-middle.mirror` |

Use `--marks "curve/*"` to draw section rings, guide rails and axes. Add `--surface 0` for curves alone. The skin is a single piece, so use the family's curves to frame a close-up with `@focus`.

## Probe marks

Use `--marks "probe/*"` to see points the generator sampled in open spaces such as the gaps between fingers or legs. Read the mark kind before interpreting a point.

| Mark | Meaning |
| --- | --- |
| `probe/empty` | The sampled point lies outside the skin |
| `probe/filled` | The point lies inside or on the skin |
| `probe/outside-hull` | The point is outside the source families' convex hull |

A probe the generator could not place is listed with its reason and has no mark.
