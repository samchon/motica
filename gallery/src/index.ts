/**
 * Browser-safe gallery catalog, archetypes, baked take codec, scene records,
 * and shared types. Motion planning, human posing, and Node-only checks live
 * under `@automovie/gallery/compute` and `@automovie/gallery/checks` so page
 * bundles never pull `@automovie/motions`, `@automovie/human`, or `node:*`.
 */
export * from "./archetypes/ArchetypeFamilyExports.generated";
export * from "./archetypes/ArchetypeRegistry";
export * from "./baked/BakedTake";
export * from "./playground/PlaygroundAddress";
export * from "./playground/package/playgroundRefusal";
export * from "./playground/structures/IPlaygroundComposition";
export * from "./playground/structures/IPlaygroundRefusal";
export * from "./playground/structures/IPlaygroundTimeline";
export * from "./playground/structures/IPlaygroundVerdicts";
export * from "./scenes/SCENE_FPS";
export * from "./scenes/SCENES";
export * from "./scenes/SceneTake";
export * from "./scenes/SceneTrack";
export * from "./scenes/data/GALLERY_MOTION_EXAMPLES";
export * from "./scenes/data/SCENES_ASSISTANCE";
export * from "./scenes/data/SCENES_BLADES";
export * from "./scenes/data/SCENES_COMBAT";
export * from "./scenes/data/SCENES_GESTURES";
export * from "./scenes/data/SCENES_HOUSEHOLD";
export * from "./scenes/data/SCENES_PARTNER";
export * from "./scenes/data/SCENES_VEHICLES";
export * from "./scenes/data/SCENES_WARDROBE";
export * from "./scenes/data/UNSTAGED_ENTITY_LAWS";
export * from "./scenes/data/SceneBuild";
export * from "./scenes/formatSceneChain";
export * from "./scenes/package/SceneArchetype";
export * from "./scenes/package/scenePracticalLight";
export * from "./scenes/sceneTrajectoryBuilder";
export * from "./scenes/structures/IScene";
export * from "./scenes/structures/ISceneChainNames";
export * from "./takes/FILM_FPS";
export * from "./takes/structures/ITake";
export * from "./takes/structures/ITakeRequest";
export * from "./takes/structures/ITakeResponse";
