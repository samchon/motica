# Polygon man audit

Owner of this page: `motion-visual`. Inspected 2026-12-09 on `campaign/performance` at `ccfb9d6cc1`.

## Where the polygon man is built

The figure is not an archetype. Three owners build it, none of them `motion-visual`:

| Layer | Source | Campaign owner |
| --- | --- | --- |
| Joint centres, girth radius per segment, T-pose, contact profile | `packages/human/src/skeleton/AutoMovieHumanCanonicalBody.ts` (ANSUR-derived placement laws) | excluded (realistic human) |
| Ring sections of every module (shape, taper, offsets) | `packages/engine/src/internal/humanoid-ring-modules/resolveHumanoidRingModules.ts`, public `AutoMovieEngineKinematics.resolveAutoMovieHumanoidRingModules` | `motion-core` |
| Mesh assembly, bands, caps, materials | `packages/render/src/internal/polygon-body/buildHumanPolygon*.ts` | `render-perf` |
| Capture subject that draws it | `packages/motions/src/executable/internal/MotionCaptureFigure.ts` | `motion-visual` |

The ring modules also feed the body's collision solids: `packages/human/src/internal/canonical-body/canonical-solids/humanCanonicalSolidsBuild.ts` calls the same engine resolver. A ring change therefore moves contact profiles and motion plans, not only the picture.

Joint placement reads anatomically right in the stills (stature, inseam near 0.47 of stature, head about 1/7 of stature, head breadth about 0.38 of shoulder breadth). The awkwardness comes from how the rings dress the joints, which is `motion-core`'s resolver, not Human's skeleton. No Human change is needed for the form findings below.

## Capture conditions

- Command: `pnpm --dir packages/motions node:capture -- --case gallery,bodies --views front,side,threeQuarter`, `CHROME_PATH` set to the local Playwright `chromium-1234` (the CLI's expected `chromium_headless_shell-1234` is not installed on this machine).
- Renderer: GPU, 720×720 orthographic fitted views, ambient plus one sun, flat-shaded clay `0xc7b6a3`.
- Bodies: `m-average` (gallery), `f-small`, `m-average`, `m-tall` (bodies).
- Stills: `packages/motions/media/capture/{gallery,bodies}/` (gitignored).

## Form findings

| ID | Cells | What reads wrong | Cause in the resolver |
| --- | --- | --- | --- |
| F1 vulture neck | `gallery` t000 right, three-quarter; `bodies` t000 right | The neck is a thin tube leaning about 30° forward from behind the shoulders to the head. No throat: the space under the chin is empty and the head hangs in front of the chest. | `neckRings` are `section(at(neck), r, r)` and `section(at(head), 0.92r, 0.92r)`: circles centred on C7 and the atlas. The cervical joints lie at the back of the neck and the C7-tragus line leans about 40° from vertical (craniovertebral angle about 50°), so a tube on that line has no front. A neck section's centre lies forward of the vertebral bodies; its front runs near-vertical from the jugular notch to the chin. |
| F2 cranium | `gallery` t000 front, right; `bodies` t000 front | Front view: the vault rises to a faceted point (bullet head). Side view: no occiput behind the nape, a flat face plane sloping back to the chin like a beak. | The two cranial rings sit at 0.35 and 0.75 of the atlas-to-crown line with 1.0/0.92 and 0.85/0.80 of the head radius, then close on the crown pole; they do not lie on the cranium's ellipsoid. All cranial rings are centred on the atlas line, so nothing extends behind the nape. |
| F3 pelvis skirt | `gallery` t000 front, right; t005 right; `bodies` t000 front | A flat horizontal cut across the crotch, full hip breadth, with the thighs hanging under it; in side view a step front and back where the pelvis is deeper than the thigh and lumbar. Reads as a box of shorts. | The hip module's bottom section is `section(pelvisBottom, hips.radius, hipBreadth)`, a full-breadth disc one thigh radius below the hip joints. The thigh tops already fill the outer hips, so the full-breadth bottom ring is what squares off the crotch. |
| F4 coat-hanger shoulders | `gallery` t000 front; `bodies` t000 front | A straight triangular slope from the neck ring to the shoulder joints, then thin arm tubes starting at the joint; no shoulder cap, the arm root reads pinned to a corner. | The chest module closes from `section(shoulderCentre, chest.radius, shoulderBreadth)` straight to the neck ring; the upper arm's first ring is its girth circle at the glenohumeral joint, inside the chest's corner. |
| F5 column limbs | `gallery` t000 front, t005 right | Thigh, shank, upper arm and forearm are constant columns to mid-length, then one taper to the next girth; the thigh does not narrow toward the knee and the shank has no calf. | Generic limb rings: start `bone.radius`, middle `bone.radius`, end `min(bone.radius, next.radius)`. One girth per segment gives no proximal-distal taper. |
| F6 open hinge seams | `walk-normal-m-average` t000.600 front (right knee); `walk-path-m-average` t000.251, t000.600, t001.000 front (knees), t000.600 front (elbow) | Under flexion the knee opens a wedge on its front: the shin's proximal end shows as a dark elliptical cap below the thigh, whose end sits inside it with a step. The elbow shows the same step. Reads as two stacked tubes, not a knee. | Modules are rigid per bone (`packages/render/src/internal/polygon-body/buildHumanPolygonParts.ts`). The generic limb's end ring is a flat `min(bone.radius, next.radius)` section at the joint centre, perpendicular to its own axis, and the child's first ring is a flat section at the same centre on the child's axis. Flexion hinges the two flat ends apart, opening a wedge of the flexion angle on the extensor side. |

## Motion findings

Read 2026-12-09 from the batch-2 stills that finished (`walk-slow`, `walk-normal`, `walk-fast`, `walk-path` on `m-average`, `right`/`front`/`three-quarter@focus=human.polygon@follow`). `run`, `crouch`, `everyday-seat`, `floor` and `striking-kicks` wait for the CI batch (`inventory.md` § Next batch).

| Case | Read | Verdict |
| --- | --- | --- |
| `walk-normal` | Start from rest to steady gait. Toe-off lifts the heel with the toes planted; heel strike lands heel first; the arms counter-swing the legs; all harness verdicts pass (slide, floor, foot rotations, ankle goals, event continuity, stop, Froude speed). | Gait sound. Form defects only: F1, F2 in the side view, F3 at the crotch, F6 at the flexed knee. |
| `walk-slow`, `walk-fast` | The first second looks nearly identical across speeds, because both start from rest. At steady state (t 2.0 to 2.8 s, side view) the fast walk takes visibly longer steps with more forward lean, and the slow walk takes shorter steps. | No defect: speed reads in step length, cadence and lean. |
| `walk-path` | The turning walk seen from `front` is an oblique rear three-quarter, so sagittal arm swing projects sideways; it is not abduction. | No defect. F6 repeats at both knees and the elbow. |

Observation to recheck after F5 and F6: at `walk-normal` t000.252 right, the stance foot's toe strip reads apart from the forefoot, just above the sole line. The toes are separate digit modules; whether they float or only read apart through the forefoot's flat end ring is decided in the next batch at higher magnification.

## Requested ring corrections (to `motion-core`)

Keep the module count, the eight-sided sections and the ring counts (except items 4 and 6); change only ring centres, radii and breadths, derived from the bones the resolver already reads. The same rings make Human's collision solids (`humanCanonicalSolidsBuild` calls this resolver), so expect profile and plan movement and update the owners' tests by cause.

1. F1 neck: centre the neck's two sections on the neck's own section centre, forward of the C7 and atlas joints, so its front rises near-vertical from the chest's top ring to under the jaw and its back follows the nape. The chest module's top ring is the neck's lower ring; move them together.
2. F2 cranium: place the cranial rings on the cranium's ellipsoid (vault centre forward of and above the atlas, reaching behind the nape), so the vault reads round from front and side and the occiput stands behind the neck. Keep the rings where the face regions read their anatomy.
3. F3 pelvis: narrow the hip module's bottom section to the crotch, between the thighs' inner borders, instead of the full hip breadth; the thigh tops already fill the outer hips.
4. F4 shoulders: give the chest the trapezius line, a convex slope from the neck to the acromion instead of a straight cone. A straight band cannot bend, so this item alone may add one eight-sided ring to the chest module, between the shoulder ring and the neck ring. Start the upper arm's first ring at the shoulder's outer border so the arm root meets a shoulder cap.
5. F5 limbs: taper the generic limb rings from the segment's own girth to the next segment's girth along the segment (thigh toward the knee, the shank's calf then the ankle, the forearm toward the wrist), instead of a constant column to mid-length.
6. F6 hinge seams: close each hinge end on the joint's sphere instead of a flat ring. Past the generic limb's end ring (the joint centre, radius `rho = min(bone.radius, next.radius)`), add one bevel ring at `rho·cos θ`, set `rho·sin θ` beyond the joint along the segment's axis (θ about 45°), and mirror it before the child's first ring. Both ends then lie on the same sphere of radius `rho` about the joint, so any flexion shows a closed, rounded knee or elbow. This is the artist's mannequin's ball joint on the same eight-sided rings. The rings lie on the capsule of radius `rho` about the joint, so the collision solids keep their capsule caps. It adds one ring per hinge end; apply it to the knee, elbow and wrist, and to the ankle if its stills show the same wedge.

Filed in `.wiki/issues/dossier.md` § Cross-owner requests on 2026-12-09 (re-filed the same day after a dossier rewrite dropped it). `motion-visual` recaptures `gallery` and `bodies` (front, right, three-quarter) after the change and records the outcome here.

## Measured ring specification (2026-12-10 11:50)

The corrections above, with the measures each ring takes. Every tape below is already a field of `IAutoMovieHumanBodyAnatomy` that Human resolves for every body; the resolver receives one radius per bone (`IAutoMovieResolvedBone`), so items F5 and F6 need the bone records to carry the named tapes (motion-core's resolver input; Human is read-only in this campaign and already resolves them). A ring's radius is its tape over 2π; `s` runs along the segment from its proximal joint centre (0) to its distal one (1).

| Item | Ring | Where | Radius or breadth | Source |
| --- | --- | --- | --- | --- |
| F5 thigh | proximal | just below the gluteal furrow | `thighCircumference`/2π | ANSUR 1988 `THIGH_CIRC-PROXIMAL` |
| F5 thigh | distal | suprapatella, the patella's upper border | `lowerThighCircumference`/2π | ANSUR II lower thigh circumference (400.7 and 409.3 mm means, women and men) |
| F5 thigh | end | knee centre | `kneeCircumference`/2π | ANSUR 1988 knee circumference at mid-patella |
| F5 shank | calf | 1 − `AutoMovieHumanLegSites.CALF_SHARE` of the way from mid-patella down to the lateral malleolus (0.359 women, 0.346 men) | `calfCircumference`/2π | ANSUR 1988 calf height on the same subjects: share 0.6414 (SD 0.0345) and 0.6537 (0.0269) up from the malleolus |
| F5 shank | end | ankle | `ankleCircumference`/2π | Human's resolved ankle tape |
| F5 upper arm | belly | mid-segment | `upperArmCircumference`/2π | ANSUR biceps circumference |
| F5 upper arm | end | elbow centre | `elbowCircumference`/2π | ANSUR elbow circumference |
| F5 forearm | belly | `s` = 0.215 of elbow centre to stylion | `forearmCircumference`/2π | `AutoMovieHumanForearmBelly.BELLY` (median of four scanned references) |
| F5 forearm | end | stylion | `wristCircumference`/2π | ANSUR wrist circumference |
| F3 crotch | hip module's bottom ring | one thigh radius below the hip joints, as now | half-breadth = half the hip joints' separation − the thigh's proximal radius | the thighs' inner borders meet there, so the ring closes the crotch between them instead of spanning the hips |
| F6 hinge | bevel, each side of the knee, elbow and wrist | `rho·sin θ` from the joint centre along the segment's axis, θ = 45° | `rho·cos θ`, `rho` = min of the two segments' end radii | the joint's sphere of radius `rho` |

Scale check on the ANSUR 1988 tape-on-stature regressions for a man of 1,758 mm: thigh 597, knee 387, calf 378, elbow 277, forearm 281 and wrist 174 mm, radii 95.0, 61.6, 60.2, 44.1, 44.7 and 27.7 mm. The thigh therefore narrows by a third from the furrow to the knee, and the forearm by 38% from its belly to the wrist; the current column rings hold the proximal radius to mid-segment.

F1, F2 and F4 take no new tape: F1 places the neck sections on the neck's section centre (the craniovertebral angle of about 50° puts the C7-to-tragus line about 40° off vertical, so the front of the neck stands forward of that line by the neck radius); F2 fits the cranial rings to an ellipsoid through the crown the head bone already carries (`tip`) with its `radius` as the half-breadth (Human's anatomy has no head length or breadth tape); F4 adds the trapezius ring halfway from the neck ring to the acromion, raised to the shoulder's convex line, and starts the upper arm at the acromion's outer border.
