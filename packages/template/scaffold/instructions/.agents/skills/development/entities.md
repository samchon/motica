# Entity work

Build each subject from its settings or brief record, [project context](../production/project-context.md) and the installed package's JSDoc. A standalone asset defines its views and controls without a screenplay.

## Coarse first

Keep forms simple enough to read motion, staging, timing and camera. Distinguish or characterize subjects with solid colors.

### People

<!-- @reference `AutoMovieHumanCanonicalBody` in `@automovie/human`, `AutoMovieRenderHumanPolygon.createFigure` and `AutoMovieRenderHumanPolygon.build` in `@automovie/render`, and `AutoMovieMotionProp.hang` and `AutoMovieMotionProp.sheathe` in `@automovie/motions`. -->

Prepare each person with `AutoMovieHumanCanonicalBody` from `@automovie/human`. Unless another representation is commissioned, render the polygon man with `AutoMovieRenderHumanPolygon.createFigure` from `@automovie/render`. Use `AutoMovieRenderHumanPolygon.build` only for a faceless silhouette or a custom face, because `createFigure` supplies the cartoon face that makes head facing and gaze readable. Compose crowd bodies through the group capability.

A person has no modeled surface of its own. Clothing, a modeled face and a build beyond the body facts stay out.

Build worn and held equipment as [objects](#objects) and fit them under [rigging](../3d-modeling/rigging.md#binding). Place a hip carrier with `AutoMovieMotionProp.hang` and seat its blade with `AutoMovieMotionProp.sheathe` from `@automovie/motions`.

### Objects

Instantiate a matching export from `@automovie/archetypes` with the subject's facts and seed, because installed archetypes supply verified proportions and contact affordances that motion actions read. When none fits, build a coarse form with the affordances, mass and articulations its actions need.

Pass the object's affordances, the sites where actions meet it, to the installed motion vocabulary. Take the object's own movement, such as a ride, a gait or a fixture's run, from the installed law that publishes it.

### Everything else

Identify other subjects with the simplest [coarse form](../3d-modeling/coarse-forms.md). Move an animal, craft or vehicle that no archetype provides with the law of its kind in `@automovie/motions`.

## Atmosphere, effects and cloth

<!-- @reference `IAutoMovieStage`, `IAutoMovieEffectRecipe`, `IAutoMovieWorldEffectZone`, `IAutoMovieShotEffectCue`, `IAutoMovieFluidDomain`, `IAutoMovieWaterFeature` and `IAutoMovieWind` in `@automovie/interface`; `AutoMovieEngineEffect.materializeCompiledEffects` and `AutoMovieEngineFluid.validateWaterFeatures` in `@automovie/engine`; `IAutoMovieRenderFilmProduction.shotEffects` in `@automovie/render`; `AutoMovieMotionWave`, `AutoMovieMotionCloth`, `AutoMovieMotionSail`, `AutoMovieMotionProp.vegetationPose`, `AutoMovieMotionProp.vegetationSiblingPose` and `AutoMovieMotionProp.flutterInWind` in `@automovie/motions`; `AutoMovieArchetypeFracture` in `@automovie/archetypes`. -->

Set a set's fog or haze on its stage.

Stage smoke, dust, mist and spray as effect recipes placed in effect zones and switched on per shot by effect cues. Materialize each shot's effects with `AutoMovieEngineEffect.materializeCompiledEffects` and declare them under the shot's id in the film's `shotEffects`. The host builds, samples and hides them, so the film adds no effect mesh and updates none in `seek`. Approximate falling or thrown particles, such as rain, snow, sparks or debris, with a recipe's ballistic motion.

Fill a building's pool, basin or channel with simulated water as a fluid domain and a water feature that binds it to the space it fills. Admit them with `AutoMovieEngineFluid.validateWaterFeatures` and declare both in the same shot's `shotEffects`, with the shot's material library when a feature names a material.

Move a water surface with `AutoMovieMotionWave`. Hang a pinned cloth, flag or sail with `AutoMovieMotionCloth` or `AutoMovieMotionSail`. Break an object into pieces with `AutoMovieArchetypeFracture`.

Bend a plant's branches, stalks or grass in the shot's wind with `AutoMovieMotionProp.vegetationPose`, or `AutoMovieMotionProp.vegetationSiblingPose` for several branches of one plant. Drop a leaf, card or sheet of paper through the same wind with `AutoMovieMotionProp.flutterInWind`. Give each shot one `IAutoMovieWind`, and reuse its gust seed in adjoining shots so the gusts continue across the cut.

Compose a compound event, such as an explosion, from these parts and a flame cue with its practical light.

### What stays out

Carry appearance beyond the coarse form in canon references and the [shared generation prompt](../video/diffusion/prompts.md#shared-description), or in a direct 3D detail option. Use images as references for coarse motion. A direct finish can use installed material textures and surface graphics.

## Flames, screens and lettering

<!-- @reference `IAutoMovieFlameCue`, `IAutoMovieSurfaceGraphicTrack`, `IAutoMovieSurfaceGraphic`, `IAutoMovieSurfaceGraphicLayer`, `IAutoMovieAffordance` and `IAutoMovieFontSource` in `@automovie/interface`. -->

Author a flame cue on the shot at the flame frame of each lit candle, lantern, torch, lighter or fire ring. Bind it to the practical light that flame motivates.

Put pictures and text on a prop's `screen` or `face` surface with a surface-graphics track. Show another staged camera's view with a feed layer. `IAutoMovieSurfaceGraphicTrack`, `IAutoMovieSurfaceGraphic` and the surface's `IAutoMovieAffordance` set each field, its units and its refusals.

Letter only from a font source the shot lists, recorded under [media records](../production/media-records.md#fonts-and-stills). For raised letters, such as channel letters over a storefront, decode the font in production code and build the lettering mesh as a set piece.

## Detail

Build commissioned detail as an option of the entity. Keep identity, dimensions, pivots, attachments, contacts and controls independent of it.

Author motion, accept catalog cases and review segments on coarse forms. For direct delivery, enable detail to the extent the adopted look requires it. Record the chosen representation in [project context](../production/project-context.md).

Compare both settings on the same segments for proportion, pivots, contacts, deformation, visibility, timing and silhouette.

## Inspection

Inspect the entity against its cited facts. For a scene, check its required states with the actual cameras, neighboring subjects and motion. For a standalone asset, test the commissioned views and controls. For an entity checked in a separate catalog case, use the case's declared views, motion and conditions.
