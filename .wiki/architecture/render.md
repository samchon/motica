# Render architecture: the per-frame draw path (render-perf)

How one captured frame is drawn, in order, with the owning files under `packages/render/src/internal/draw-session/`.

The refused-frame clause of step 1 landed in b789b4ac23 and the "Film event sound" section in d7568210fa. `test-run` 48471870048 (9088fc796e) passes the render, engine and cli tests of both.

1. The host calls the page's draw global once per pass (`drawSessionFrame` → `drawSessionCall`). Each pass is one `page.evaluate`, and a frame sends all its passes together. A call is asked at once, but its timeout starts when the session's previous call answers or times out (`IDrawSession.answered`), so its wait in the page queue spends none of it. `video-rendering/renderDrawnVideo` asks for `draw-session/DRAWN_AHEAD` (2) frames beyond the one it writes, asks for none once a requested frame is refused, and settles those in flight before it reports a failure. `capture-host/run` asks for capture cells the same distance ahead: each cell's journal check and draw request follow the previous cell's, so reuse and draws keep plan order, and every still, row, sheet and journal entry is written in plan order. A failed capture asks for no further draw and settles those in flight before it rejects. Activities therefore overlap. A host that reports where a run stopped must name the oldest operation not yet acknowledged, not the latest request, and must place a `draw-pass` by its `seconds`. Raw RGBA goes over a loopback HTTP POST when the host provides a frame transport (`drawCallToEndpoint`), otherwise Base64 over CDP (`drawCall`). The CLI transport keys each upload by its own transfer id, so frames in flight stay apart (#4982).
2. `drawCallParts` queues the call (`queueDrawSubmission`): one submission at a time runs `submitDrawCall`, and the readback completes while the next call places. WebGL runs commands in submission order, so a queued readback holds its own picture. `submitDrawCall` sizes the raster (beauty is 2x2 supersampled, `SUPERSAMPLE`), resolves the camera, and places the second through `inspectDrawPlacement`. Placement is kept between passes at the same second when the subject counts its seeks (`createDrawPlacement(reusesPlacement)`).
3. Diagnostics, when requested, run `inspection.observe`, which reaches `production-admission/inspectFilmProduction`. That runs the persistent collision world (`collision-inspection/createPersistentCollisionWorld`, `syncPersistentCollisionWorld`, `placePersistentProxyGeometry`) and the motion sweep. This is the heaviest CPU stage measured (#4981).
4. Film compositing draws the picture (`film-compositing/*`).
5. `readDrawResultParts` queues the GPU filter and pooled PBO readback (`downsampleDrawCanvas`, `readDrawTargetPixels`), assembles labels, legend and patterns on the CPU, then awaits the bytes (`waitDrawFence`). The bytes land in a buffer from `ILoaded.packedBuffers`. `drawCall` returns it to the pool after encoding, and `drawCallToEndpoint` after `fetch` has copied the body.

Recorded collision parts (jointed bodies and rigid assemblies) are found through the `JOINTED_BINDINGS`/`ASSEMBLY_BINDINGS` WeakMaps first, then by uuid or the bind uuid stamped in `userData[RECORDED_PART]` (`recordedPartsByUuid`), so clones keep their exclusions.

## Shot effects and water (#5027, b861043771)

A film declares each shot's compiled effects, fluid domains, water features and material library in `IAutoMovieRenderFilmProduction.shotEffects`. `selectFilmSubject` wraps the mounted subject after its soft props (`production-scheduling/bindFilmShotEffects` → `draw-session/bindDrawSceneShotEffects`):

- At mount, `shot-effects/buildSceneShotEffects` builds every effect billboard (`buildInstancedEffect`) and every water surface and spray (`mountWaterFeature`, through `AutoMovieEngineFluid.prepareLowerWaterFeature`) once, hidden, under one `shot-effects` group.
- After each placement it samples the placed shot's at its shot-local second through the film camera and hides the others. `seekShot` names the shot and second; `seek` and `place` take the playback entry on screen (`playbackEntryAt`, `playbackEntryTime`), or every declared shot at the film second without playback.
- The engine replay keeps its last step, so playing forward advances only new steps. Reads of one solver step share one state and surface, and the mesh is not uploaded again.
- The group carries the collision record `{ kind: "intangible" }` (`bindCollisionIntangible`). `collectCollisionParts` and `createPersistentCollisionWorld` skip the subtree, so billboards and water raise no collision part and do not push a frame off the persistent broadphase.

## Film event sound (#5042)

A film declares each played shot's sound events and compiled source in `IAutoMovieRenderFilmProduction.eventSound`, with an optional propagation profile, beside or without `sound`.

- `selectFilmSubject` gives the subject a lazy `soundEvents`. Its reader, `production-scheduling/lowerFilmEventSound`, calls the engine's `AutoMovieEngineSound.lowerFilmSoundEvents` on the film clock: the playback entries when playback is declared, or else every declared shot from second zero over the film's duration.
- The engine places each event once per entry that plays its instant. The frame is `round((start + (t − offset) / rate) · fps)`, kept only inside the entry's frame span. Each shot is prepared once and each occurrence sampled once, heard from that shot's camera. Each placement gets its own id `${entry}:${shot}:${occurrence}` and seed.
- `describeDrawScene` reads `soundEvents` once into the capture subject. `renderDrawnVideo` mixes them through `mixFilmSound`, with the film's sound list or with an empty one, and refuses a subject that declares sound beside a soundtrack.
- No film path derives an event's `acousticResponse` (a room path), so the mix plays each event on its direct path. The removed timeline planner did not derive one either: it copied `acousticProfile` into the plan as provenance only.
