# Entity laws in the gallery (#5099)

Owner: `tests-ci`. Started 2026-12-10 19:39 KST by tests-ci `619e9bbb`, during the research of [#5099](https://github.com/samchon/automovie/issues/5099). Read it with [handover.md](handover.md). The research below records the 19:44 KST baseline.

#5099 asks the gallery to stage every public law of `packages/motions/src/entity/` on its stock entity with serializable inputs, to list a reason for a law with none, to bake one take per composed law, and to fail a gallery check for a law with neither.

## Implementation after the handover

`130d3a2997` adds serializable entity studies and actorless take preparation. The gallery reads rigid channels, cloth and water on the same film clock. It stores each dynamic surface's topology once. The [scene roster](../../gallery/src/scenes/data/SCENES_ENTITY.ts) covers both #5099 and #5100. Its [inventory test](../../gallery/src/scenes/data/SCENES_ENTITY.test.ts) checks each published law and reads the [stock binding gaps](../../gallery/src/scenes/data/UNSTAGED_ENTITY_LAWS.ts).

The selected local bake staged 42 entity takes. The other four refused in the dog sit and stand contact chain, the horse-cart scapula limit and the pigeon gait row. The run spans shared source changes. The pigeon row now describes its intended duty factor in seconds in `959ed4f283`. The corrected catalog still needs a complete bake, static playback and still review. [Diagnostic and CI record](inventory.md#gallery-verification-follow-up)

The stock lane, bowling ball and pins provide geometry and mass properties. `AutoMovieMotionProp.bake` also needs a one-segment native profile with explicit contact coefficients for each body, and the gallery would need to prepare and sample its asynchronous replay. The stock pin declares its mass and solid sections without a measured lane contact pair. [Deck inputs](../../packages/interface/src/motion/IAutoMovieMotionHumanPrecisionDeck.ts) · [Stock pin](../../packages/archetypes/src/internal/ball-equipment/createBowlingPin.ts)

The stock breakaway capture uses `archetype.broken(hit)` for its declared pieces. `AutoMovieMotionHumanPerformance.fracture` can place those pieces at an actual recorded hit while preserving the model and its film cue. The gallery still has a fixed prop roster and needs a replacement binding to stage that scene. `AutoMovieMotionProp.fracture` covers an independently authored convex hull and site partition. [Stock breakage](../../packages/archetypes/src/executable/internal/archetypeCaptureBreakage.ts) · [Performance fracture](../../packages/motions/src/perform/AutoMovieMotionHumanPerformance.ts) · [Convex fracture law](../../packages/motions/src/entity/AutoMovieMotionProp.ts)

## Baseline research

## What the gallery has

- A moving object reaches the performance as a prop with a placement track and articulation tracks. `playgroundVehicleTrajectory` adapts a floor route (`IObject.trajectory`) to that prop through `ArchetypeRegistry.IRide`: `at(seconds)` gives `{ placement, state, archetype? }`, and `instants` lists the ride's named seconds. Only the car, bicycle, motorcycle, horse, pony, cart and carriage build a ride (`RIDE_BUILDERS`). The car, bicycle and motorcycle rides run `AutoMovieMotionVehicle.drive` (`playgroundVehicleDrive`).
- `TakeCompute.take` reads each prop's frame from `performance.prop` and its moving parts from `model.articulate(performance.state(...))`. The take lasts `performance.end`.
- `PlaygroundChain.build` refuses a composition with no action (`PlaygroundChain.ts:66`). No take exists without a person.
- `MotionInventory`'s completeness type derives its owners from `typeof Motions` (`AutoMovieMotionHuman${string}`). The non-human owners are the 18 namespaces of `entity/index.ts`, the five of `legged/index.ts` (Crab, Frog, Invertebrate, Legged, Quadruped) and `AutoMovieMotionEntityVerdicts`.

## Design

- **Composition.** `IObject.law` holds one law call: the law's name and its props, less what the gallery derives. The gallery supplies `entity` (`AutoMovieEngineEntity.fromModel` of the object's archetype) and the root placement from the object's `x`, `y`, `z`, `yaw` and `rotation`. A function input takes a declared form the composition stores, such as the fish's amplitude envelope. A prepared engine input (a course plan, a path) is stored as the data its kernel prepares from.
- **Readers.** A law's plan becomes an `ArchetypeRegistry.IRide`: placement from `pose(t).root`, state from `pose(t).travels`, instants from the plan. So the performance, the contacts, the prop tracks and the take reuse the ride path. A group law (a flock, traffic, a consist) is computed once per build and read by member index.
- **Duration.** A take lasts until the later of the performance's end and every law's finite end.
- **Inventory.** A typed record names, for every public function of every entity owner, the scene that composes it or the reason it has none. A gallery test fails for a public law with neither, and for a composing scene that does not call its law.

## Classification (research, unverified)

A law is composed when it returns an entity plan (or one frame plan per member) and a stock archetype carries the links it names. The gallery adds no binding logic a law lacks; such a gap goes to the motions owner through triage-wiki.

| Owner | Composed on | Listed with a reason |
| --- | --- | --- |
| Aircraft | `flight`, `along`: Aircraft (`propeller`, a crank) | none |
| Rotorcraft | `autorotate`: Helicopter (`mainRotor`, `tailRotor`) | `flight`: a quadrotor's four rotor links; no stock drone |
| Bird | `flight`, `bindWings`: Bird (`leftShoulder`, `rightShoulder`, `leftWrist`, `rightWrist`) | `walk`: the stock bird has no leg links or planting feet |
| Fish | `bodyTailPose`: Fish (chain hinges) | `bodyTail`: a wave with no entity, played by `bodyTailPose` |
| Snake | `serpentinePose`: Snake (chain hinges) | `serpentine`: a wave with no entity, played by `serpentinePose` |
| Flock | `swarm` (Insect), `birds` (Bird), `school` (Fish), `plan` | none |
| Prop | `vegetationPose` (Flower), `vegetationSiblingPose` (open: a stock entity with sibling hinges), `roll`, `slide`, `spinDown`, `flutter`, `flutterInWind`, `articulate` (open: their stock props); `sheathe` and `hang` already in the gallery | `vegetation` (a bend with no entity); `toppled`, `pocketed`, `goals` (score readers that move nothing); `bake`, `fracture*` (open) |
| Machine | `stroke`: SiegeEngine (`arm`, with `counterweight` and `winch` following by ratio) | `drawbridge`, `crankSlider`, `ferrisWheel`, `clock`, `pickAndPlace`, `crane`: no stock rig |
| Fixture | `elevator`: Elevator (open: its car slider's id) | `hammock`, `pogo`: no stock entity; `conveyor`: the escalator and walkway carry no band link; `swing`, `seesaw`, `turntable`: the swing, seesaw and roundabout carry no hanger, beam or spindle link |
| Rail | `train`, `tram`: RailCarriage | `cableCar`: no stock cable car |
| Spacecraft | `launch`, `land`, `slew`, `dock`, `orbit`, `orbitFromState`: Spacecraft (open: orbital scale) | none |
| Sail | none | `steady`, `turn`, `plane`, `prepareWake`: they return hull values, not an entity plan, and motions binds none to the Dinghy rig |
| Jellyfish, Squid | none | `pulse`, `jet`: no stock entity, and a jet plan with no entity binding |
| Wave | none | `ocean`, `spray`: a water surface and a fluid patch, not an entity |
| Cloth | open | `capsuleExchange` (open: the cloth domain and how a take carries cloth) |
| Traffic | `street`: Cars on declared lanes | none |
| Vehicle | `drive` (in the gallery), `drift`, `skid`, `handbrakeTurn`: Car; `tow` (open: its leader) | `imprint` (open: a ground history, not an entity) |

## Open

- How an entity scene takes no person: a take path with no performance, or an onlooker whose `look` follows the entity (`IAutoMovieMotionTargetProp`). Spacecraft in orbit admits no onlooker.
- The legged owners are not in #5099's scope; triage-wiki filed them as [#5100](https://github.com/samchon/automovie/issues/5100) at 19:40, accepted for tests-ci.
