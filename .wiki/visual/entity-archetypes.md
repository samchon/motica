# Entity-law archetypes (#5028)

Owner: `motion-visual`. Plan and evidence for the archetypes the entity laws of `packages/motions/src/entity` bind.

## What a pairing needs

An entity law binds an `IAutoMovieEntity<Link>` (`packages/interface/src/entity/IAutoMovieEntity.ts`): a rig of links and joints, the bodies on its links, its sites and its effectors. Admission is `AutoMovieEngineEntity.admit`. The archetype supplies two things:

- the drawn model, built with `AutoMovieArchetypeBuilder` parts, its moving parts carried by articulation affordances (`hinge`, `wheel`, `crank`) whose ids are the law's links and which chain through `rides`;
- the entity, with no bespoke rig code: `AutoMovieEngineEntity.fromModel(model)` (`packages/engine/src/entity/AutoMovieEngineEntity.ts`) lowers each articulation affordance to a link of its own id, child of the one it `rides`. A `hinge`, `knob` or `wheel` becomes a revolute joint about its frame's `+Y`, ranged by its `travel`; a `crank` without travel becomes continuous. The parts an articulation names ride its link, and the rest ride the `root`.

So a bird is a trunk with one `hinge` per shoulder, its frame's `+Y` along the body axis, and one `hinge` per wing hand riding the shoulder. A rotor is a `crank` without travel. A fish or snake is a chain of hinges with `+Y` up, each riding the one ahead. The quadruped's derived rig (`ofQuadrupedEntityArchetype`) is not the pattern; it exists because quadruped bars predate articulations.

The law's acceptance is a Vitest per pairing: prepare the law on the archetype's entity, admit and pose it, and assert that the links the law drives exist and move. The draw acceptance is `pnpm --dir packages/archetypes capture --subject <name>`, with no collider overlap.

## Law inputs, read 2026-12-09

| Law | Binding | Rig the archetype must expose |
| --- | --- | --- |
| `AutoMovieMotionBird.flight` / `walk` | `wings.shoulders.{left,right}` (positive raises the wing), `wings.folds.{left,right}.link` with `folded` degrees; `mass`, `span`, `area` | A trunk root; one revolute shoulder per side about the trunk's long axis, with a range at least the stroke `amplitude` (the law refuses `wing-joint` otherwise); one revolute fold hinge at each wing's hand, range at least `folded`. Walk reads the legs. The law test's fixture rig: `internal/nonhuman-propulsion/bird-motion/flight.test.ts` `bird()`. |
| `AutoMovieMotionFish.bodyTail` | Link lengths head to tail, amplitude envelope, frequency | A chain of links along +Z, head anchored. Its envelope's mode (anguilliform to ostraciiform) follows the species. |
| `AutoMovieMotionSnake.serpentine` | Link lengths head to tail, winding degrees, frequency | A chain of body links, head at the origin, +Z forward. |
| `AutoMovieMotionAircraft.flight` / `along` | `entity: IAutoMovieEntity<Link>` | A root with +Y up and +Z forward. The law moves only the root, with every joint at rest. |
| `AutoMovieMotionRotorcraft.flight` / `autorotate` | `IRotor.link` per rotor | A root with +Y up the shaft, and one distinct continuous link per rotor about body +Y. |
| `AutoMovieMotionFlock.birds` / `school` / `swarm` | A guide plan; members by archetype | The insect sits here: `swarm` places members, and each draws as one small rigid body or a wing-hinge rig. |
| Grass, shrub, flower | No dedicated law; the environment's wind (`AutoMovieMotionWave` / cloth) or none | Rest geometry. A plant sways through a stem chain the wind law can bend; read the wind law before choosing links. |

## Order

1. Bird: the most constrained binding, and a fixture rig already exists.
2. Fish and snake: chain rigs from one link-length table each.
3. Rotorcraft and aircraft.
4. Insect through the flock's swarm.
5. Grass, shrub and flower, after the wind law is read.

Each archetype's dimensions cite a reference, and any value without one is a required parameter (issue #5028).

## Signals (2026-12-10 00:33)

Vitest transpiles without type-checking, so a green vitest proves behaviour only. Since user order 6 stopped the type watch (2026-12-10 09:43 KST), types come only from CI's `build` and `test-build`.

- Snake `591d547f5e` and fish `f37d527945` turned CI `build` and `test-build` red (run 48334766234), with 12 errors:
  - TS12028: two identities in `addChainHinges.ts`.
  - TS16345: duplicate imports in `createSnake.ts` and `createFish.ts`.
  - TS18048, TS2322 and TS2345: Partial `dimensions` read as numbers in the snake and fish tests and in `entityArchetypePairing.test.ts`.
- Fixed forward by `107b09f863`, which split `IChainJoint.ts` and reads dimensions with `?? Number.NaN`. Its targeted vitest is green: archetypes 9/9, pairing 5/5. It was pushed at 00:33. `test-build` 48370041881 passed on `983fa57fc1`, which contains it, and in `test-run` 48380464973 the archetypes suite fails only `armourMailWall.test.ts` (3,356 passed), so the snake and fish suites type-check and pass in CI.
- Aircraft and helicopter `ac5ae15cd1`: targeted vitest green. `1a50d7719b` contains every #5028 commit; its `build` 48434398943 passed, and its `test-build` 48434399188 failed only in render and the benchmarks, so the aircraft and helicopter type-check.

## Capture state (2026-12-10 13:16)

- tests-ci's `c1445bd7a1` added the nine subjects to `campaign-capture`.
- `campaign-capture` 48434399085, on `1a50d7719b` (which contains every #5028 commit), drew them in its step "Draw the rest animals, seats and entity archetypes". That step passed, and the run finished at 12:14 KST.
## Stills of 48434399085 (inspected 2026-12-10 15:00–15:10 KST)

The `capture-media` artifact was downloaded into the checkout's ignored capture folder, read, and removed at 15:47, since brief r5 keeps downloads in the system temp folder. Each subject is one `film` still: the rest member and the articulated member side by side.

- **Framing, every subject (fixed).** `subjects.ts` laid members a fixed 0.4 m apart, kept a fixed 0.1 m margin and drew 0.25 m grid cells.
  - The honey bee was a few pixels across.
  - The bird, the fish and the snake filled a fifth of the frame.
  - The aircraft's and the helicopter's floors were a moiré of cells.
  - The gap, the margin and the cell now scale with the largest member's diagonal: the gap is 0.15 of it (about the old 0.4 m beside a sofa), and the cell is the 1, 2.5 or 5 × 10ⁿ m length nearest an eighth.
- **Bird (fixed).** In `bird-raised` (wrists 60°), the swept hand's rear inner corner turned into the arm wing's plane. The two plates were coplanar at `shoulderY` and z-fought: the hatched patch on the raised wing. The hand wing now lies one wing thickness under the arm wing, as the primaries tuck beneath the secondaries. Because the wrist turns about the plates' shared normal, no sweep brings the hand through the arm. `createBird.test.ts` asserts both facts.
- **Read correct at this framing:**
  - the snake's 30° kinks at every third joint, as the subject authors them;
  - the fish's C-start curl;
  - the daisy, upright and bent 30° at the stem;
  - the bluestem clump and its bent culms;
  - the boxwood's foliage and its 10° stem bend;
  - the high-wing aircraft with struts, tricycle gear and propeller, at rest and turned 90°;
  - the helicopter with skids, main and tail rotors, at rest and turned 45°.
- **Not yet read:** the bee's body, wings and legs (the framing hid them). The round's recapture reads them.
- **Rest cycles, `rest-dog` and `rest-horse` (fixed in the tree, 15:43).** The folds, the belly support and the rise read as authored. Each tail was a stiff rod held clear of the floor, and the horse's hanging tail was lifted to horizontal while it lay. The cause was the capture's authored `tailDirection: -90`. The rest now keeps the tail's carriage and drapes it over the floor (`motion-visual-handover.md` § Round of brief r4, "Resting tail"). The dog's lead is a straight rod by design, a construction proxy until a soft lead exists.

The round of brief r4 recaptures all nine subjects with the new framing and inspects each again.

## Bird (committed `0d7e821db4`, 2026-12-10)

- Built: `AutoMovieArchetypeBird.create` draws a standing rock pigeon. Length, span and mass are All About Birds' bands. The arm wing is Johnston's (1990) mean male humerus plus ulna (45.4 + 54.9 mm), scaled by the drawn length over the band middle 0.33 m. The mean chord is the span over Pennycuick's (1990) aspect ratio (0.647² / 0.064). Body drawing shares (trunk, neck, head, bill, tail, legs, shoulder place) are named constants marked provisional: no measurement supports them.
- Hinges: `leftShoulder`/`rightShoulder` about ±Z with travel and reverse 90°; positive raises the wing. `leftWrist`/`rightWrist` ride their shoulders about ±Y, travel 90°; positive sweeps the hand back. A 90° bound is a stated geometric envelope (vertical down to vertical up), not a measured range: no source gave pigeon stroke amplitude in degrees.
- Verified: `createBird.test.ts` checks the band middles, Johnston's arm length, the fromModel rig's revolute ranges and parenting, and posed raise and tuck senses for both wings. `archetypeCaptureCatalog.test.ts` covers the new `bird` capture subject. `motions/src/executable/internal/entityArchetypePairing.test.ts` runs `AutoMovieMotionBird.flight` (flapBound) on `fromModel(bird)`: admitted, shoulders −40° at the stroke bottom, wrists fall, hands tucked at 60° in the pause. Vitest green locally 2026-12-09 23:50 and 23:57; CI found the pairing test's TS2322 on `dimensions.span` and `mass`, which `107b09f863` fixes (see § Signals).
- Not yet: stills (`--subject bird`, in the next CI capture batch). Walking is unbound: `AutoMovieMotionBird.walk` reads leg effectors the archetype does not declare yet.

## Snake (committed `591d547f5e`, 2026-12-10)

- Built: `AutoMovieArchetypeSnake.create` lays a corn snake straight along −Z, snout at the origin, its length from the Florida Museum's adult band (0.76–1.22 m). There are 12 equal links on 11 hinges `segment1`–`segment11` about +Y, each riding the one ahead, built by the shared `internal/chain-body/addChainHinges.ts` that the fish will reuse. A ball closes each joint (the F6 lesson from the polygon man), so a bend reads continuous. Mass = drawn volume × 1050 kg/m³ (soft tissue, provisional). The girth profile (neck, full trunk, vent at 0.85, taper) is a set of provisional shares.
- Verified: `createSnake.test.ts` checks the band middle, hinge spacing of length/12, the fromModel chain (`root` → `segment1` → … → `segment11`, ±90°), and that a 30° neck bend swings the last joint by 10/12·L·sin 30° with the head fixed. The pairing test prepares `AutoMovieMotionSnake.serpentine` on the lowered rig's own link lengths (12 links, a frame each). Catalog vitest green (vitest transpiles only; it is not a type check).
- Binder answered by motion-core's `2070e25679` (17:37, Refs #5028, unverified, unpushed). `AutoMovieMotionSnake.serpentinePose` takes the entity, its hinges `segment1`–`segment11` and the rig's rest gaps as links. `AutoMovieEngineMotionChain.hinges` refuses a wave that passes a hinge's 90° travel. Open: stills of the wave played on the archetype, in this thread's round.

## Fish (committed `f37d527945`, 2026-12-10)

- Built: `AutoMovieArchetypeFish.create` holds a rainbow trout straight along −Z, snout at the origin, belly at Y = 0. Length is from the Missouri Department of Conservation's band (254–381 mm TL). Mass is FishBase's length–weight relation W = 0.00933·L^3.03 (g, cm). Six equal eight-sided convex links run from snout to caudal peduncle (0.85 L), deeper than wide (provisional depth 0.22 L, width 0.12 L), on 5 hinges `segment1`–`segment5` about +Y, ±45°. The dorsal fin rides link 2 and the caudal fin the last link, which runs to the tail tip. The pectoral fins are on the head.
- Verified: `createFish.test.ts` checks the band middle, FishBase mass, hinge spacing, the caudal fin on `segment5`, and the fromModel chain with ±45°. The pairing test prepares `AutoMovieMotionFish.bodyTail` (subcarangiform envelope) on the lowered links. Catalog vitest green (vitest transpiles only; it is not a type check).
- Binder answered by the same `2070e25679`: `AutoMovieMotionFish.bodyTailPose` binds `segment1`–`segment5`, and it refuses a wave past their 45° travel. Open: a bent chain's convex links show the joint wedge (F6) on the outer side. The snake closes it with balls; a compressed body would need an eight-sided joint cell, which waits on the stills.

## Aircraft (2026-12-10)

- Built: `AutoMovieArchetypeAircraft.create` is a Cessna 172S-class high-wing aircraft on its tricycle gear. +Y is up and the nose faces +Z, as `AutoMovieMotionAircraft` reads a rig. The origin is on the ground under the main axle, so takeoff rotation pivots on the main wheels.
  - Fixed bands: length 8.28 m, span 11.00 m, height 2.72 m (AOPA fact sheet; EASA TCDS A.024).
  - Mass: 744 kg (AOPA empty) to 1157 kg (EASA maximum takeoff weight).
  - POH section 1 constants: propeller 76 in, ground clearance 11.25 in, wheelbase 65 in, wing area 174 sq ft. The chord is area / span.
  - Provisional shares from the three-view cover stations, heights, tail and gear.
  - Geometry: cowling, cabin and tailcone are convex cells through `fuselageStation`, which is shared with the helicopter. The wing is one box. There are two struts, a tailplane, a fin, three gear legs and three wheels.
  - Articulation: the `propeller` crank about +Z with no travel, so it lowers to a continuous joint. It carries the spinner and both blades.
- Verified:
  - `createAircraft.test.ts` (2 tests): dimensions, the POH chord, propeller clearance, and a continuous propeller joint whose axis stays on body +Z.
  - Pairing test: takeoff on the stock entity. The roll stays on Y = 0 until rotation at 24 s (1.4 m/s² to 28 m/s, about the POH's 960 ft ground roll at MTOW). Joint travels stay at rest.
  - Catalog vitest green (vitest transpiles only; it is not a type check), with subject `aircraft` (rest, plus `aircraft-turned` with the propeller at 90).
- Propeller binder (#5059) answered by motion-core's `f59fe14a58` (17:57, Refs #5059, unverified, unpushed). `AutoMovieMotionAircraft.flight` and `.along` take `propeller?: Link`, a free continuous joint about body Z checked at rest. The crank turns at 6 deg/s per rpm, clockwise from the cockpit, at the POH's 2350 rpm on take-off and climb, 2550 level and 600 descending, with a 3 s smoothstep throttle. The archetype's own stills (`aircraft`, `aircraft-turned`) fly nothing, so they bind nothing. A flight capture binds `propeller: "propeller"`.

## Helicopter (2026-12-10)

- Built: `AutoMovieArchetypeHelicopter.create` is a Robinson R44 II-class helicopter on skids. +Y runs up the mast and the nose faces +Z. The origin is on the ground under the mast.
  - Fixed bands from EASA TCDS EASA.IM.R.121 issue 07, section 2: length 11.66 m, hull width 1.28 m, height 3.28 m, main rotor 10.06 m, tail rotor 1.47 m.
  - Mass: 683 kg (Robinson's empty weight) to 1134 kg (TCDS maximum).
  - Layout: length runs from the main rotor's tip ahead to the tail rotor's tip behind. The hub sits 0.15 m under the height (provisional).
  - Geometry: convex cabin bubble and tailboom, mast, fin, skids with cross tubes.
  - Articulation: the `mainRotor` crank is upright, a continuous joint about +Y, the link `autorotate` binds. The `tailRotor` crank runs about +X on the boom's left.
  - Rotor speeds, for a later law: 100 % is 400 rpm; power-off 360–432 rpm (TCDS §9).
- Verified:
  - `createHelicopter.test.ts` (2 tests): dimensions, the length's span between the rotors, blade radii, and both cranks continuous with their axes.
  - Pairing test: `autorotate` on the stock entity lands at Y = 0 on the skids. The main rotor accumulates clockwise (negative) travel, and the posed hub stays on the mast.
  - Catalog vitest green (vitest transpiles only; it is not a type check), with subject `helicopter` (rest, plus `helicopter-turned` with both rotors at 45).
- Open: stills are not captured yet, because the machine slot was held.

## Insect (2026-12-10)

- Built: `AutoMovieArchetypeInsect.create` is a worker honey bee standing on six legs. Its head faces +Z, and the floor is at Y = 0 under the thorax.
  - Length band: 10–15 mm, from Animal Diversity Web.
  - Mass band: 0.08–0.12 g, provisional, not read at a source.
  - Body: a head and thorax ball, an eight-sided abdomen to the sting, legs bent at the knee, and elbowed antennae.
  - Wings: each side's forewing and hindwing, which hook together in flight, ride one hinge (`leftWing` / `rightWing`) about the vertical at the root. Travel runs −45 (forward stroke end; Altshuler et al. 2005: a ~90° hovering amplitude) to +90 (folded back over the abdomen).
  - Body shares are provisional.
- Verified:
  - `createInsect.test.ts` (3 tests): the band middles, mirrored wing roots, the lowered revolute range [−45, 90] on the root, and the fold sweeping each wing's +X back.
  - Pairing: `AutoMovieMotionFlock.swarm` plans 3 members; each member's posed entity keeps its wing hinges rigid at their drawn reach. Vitest only, 6/6.
  - Catalog vitest green with subject `insect` (rest, plus `insect-folded`).
- Open:
  - No law strokes the wings. A ~230 Hz beat is beyond 24 fps, so a stroke law would show a blur or an aliased angle, and needs an owner decision.
  - Types: `1a50d7719b`, which contains `91e617f920`, passed `build` 48434398943, and its `test-build` 48434399188 failed only in render and the benchmarks.

## Flower, grass and shrub (2026-12-10)

- Law read: `AutoMovieMotionProp.vegetation` bends one world branch given base, direction, length, radii, Young's modulus, density, leaf area and damping. `vegetationPose` drives a rig hinge, but cannot admit a lowered archetype: `fromModel`'s joint axis is the link +Y, which is also the axis the law reads the branch along. Filed to motion-core with the suggestion to read the branch along link +X.
- Shared `plant-geometry/addStemHinge`: each stem's hinge has +X up the stem and +Y level across it, square to Z. That gives a revolute joint over [−90, 90] (the vegetation law's required range), and positive travel leans the stem toward +Z. Yaw the plant to the wind.
- Built (masses provisional, not read at a source):
  - `AutoMovieArchetypeFlower`, an oxeye daisy. Height 1–3 ft, bloom 1–2 in and leaf 3–6 in, from NC State. One `stem` hinge carries the stem, rays and disc; the bloom tilts 45° toward +Z.
  - `AutoMovieArchetypeGrass`, a little bluestem clump. Height 2–4 ft and width 1.5–3 ft from NC State; blade 9–45 cm × 1.5–9 mm from Go Botany. 14 blades ride the root, and 5 culms fan to the full height and width on sibling hinges `culm0`–`culm4`.
  - `AutoMovieArchetypeShrub`, a common boxwood. Height 5–20 ft and width 5–15 ft, from NC State. The crown ellipsoid is cut into 3 convex sectors, each carried by its main stem's hinge `stem0`–`stem2`.
- Verified by vitest:
  - `create{Flower,Grass,Shrub}.test.ts`: 6/6, covering band middles, hinge ids, the [−90, 90] range on the root, and the lean toward +Z.
  - Pairing (7/7): `vegetation` on the daisy's drawn stem, in a wind along +Z, bends about exactly the hinge's +Y axis and moves the tip downwind. The material is the law test's branch, labelled as such.
  - Catalog test: subjects `flower`, `grass` and `shrub`, plus their `-bent` variants.
- Types: `06f6e01541` is in `b9fd77393c`, whose `build` 48452217968 passed and whose `test-build` 48452218134 failed only in `gallery`.
- `vegetationPose` answered by motion-core's `43f6e38230` (Refs #5028, unverified, unpushed): `prepareWorldHinge` reads the branch along link +X, and `entityArchetypePairing.test.ts` drives `vegetationPose` on `fromModel(flower)`.
- Open: stills, in this thread's round.
