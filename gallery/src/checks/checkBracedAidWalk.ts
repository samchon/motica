import { AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import { strict as assert } from "node:assert";

import { requireSceneResult } from "./requireSceneResult";
import { SceneArchetype } from "../scenes/package/SceneArchetype";
import type { checkSceneTakes } from "./checkSceneTakes";
import { sceneAffordanceFrame } from "./sceneAffordanceFrame";

/** Read planting and support on each displayed aid's normal scene take. */
export const checkBracedAidWalk: readonly checkSceneTakes.IReader[] = [
  "walking-with-cane", "walking-with-walker", "walking-with-crutch",
].map((scene) => ({ scene, takes: [0], read }));

function read({ composition, performance }: checkSceneTakes.IPlayed): void {
  const object = composition.objects?.find(({ subject }) => subject === "aid");
  assert(object);
  const model = SceneArchetype.model(object);
  const pose = performance.prop("aid");
  const action = performance.segments("walker").find(({ name }) => name === "aidWalk");
  assert(action);
  for (const station of [1, 2, 3]) {
    const planted = requireSceneResult(performance.time({ of: "aided-walk", event: `aidPlant${station}` }));
    const loaded = requireSceneResult(performance.time({ of: "aided-walk", event: `aidLoad${station}` }));
    const unloaded = requireSceneResult(performance.time({ of: "aided-walk", event: `aidUnload${station}` }));
    assert(planted < loaded && loaded < unloaded, `station ${station} plants before bearing`);
    const tip = sceneAffordanceFrame(performance, model, "aid", "tip", planted).pose.translation;
    assert(Math.abs(tip.y) <= AutoMovieEngineFilmTolerance.SITE, `station ${station} plants on the floor`);
    const stationary = pose(planted).position;
    const middle = (loaded + unloaded) / 2;
    for (const time of [loaded, middle, unloaded])
      assert(AutoMovieEngineVector3.distance(pose(time).position, stationary) <= AutoMovieEngineFilmTolerance.SITE);
    const share = (middle - action.offset) / action.motion.end;
    assert(action.motion.contacts.some(({ start, end, support }) =>
      start <= share && share < end && support.kind === "prop" && support.subject === "aid",
    ), `station ${station} keeps the grip on its braced aid`);
  }
}
