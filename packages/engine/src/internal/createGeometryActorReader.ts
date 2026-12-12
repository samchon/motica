import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryActorReader,
} from "@automovie/interface";

import { bindSelectorPlan } from "./geometry-actor-reader/bindSelectorPlan";
import { findCompiledActor } from "./geometry-actor-reader/findCompiledActor";
import { planSelector } from "./geometry-actor-reader/planSelector";
import { prepareActorPose } from "./geometry-actor-reader/prepareActorPose";
import { prepareActorSpatialReader } from "./geometry-actor-reader/prepareActorSpatialReader";
import { preparePositions } from "./geometry-actor-reader/preparePositions";
import { prepareSelectorPair } from "./geometry-actor-reader/prepareSelectorPair";

/**
 * Read actor roots, bones and pose summaries from borrowed compiled shots at
 * shot-local seconds and report unresolved selectors.
 *
 * Each reader projects only the node channels its actors read from a shot's
 * prepared object sequence, instead of sampling every object track per time.
 */
export function createGeometryActorReader(
  shots: ReadonlyMap<string, IAutoMovieCompiledShotSource>,
): IAutoMovieGeometryActorReader {
  return {
    prepareSelector: (selector, world, shot) => {
      const planned = planSelector(selector, world, shots, shot);
      return planned.success ? bindSelectorPlan(planned.value) : () => planned;
    },
    prepareSelectorPair: (from, to, world, shot) =>
      prepareSelectorPair(from, to, world, shots, shot),
    find: (actor, shot) => findCompiledActor(shots, actor, shot),
    prepareSpatial: (actor) => prepareActorSpatialReader(actor).sample,
    preparePositions,
    preparePose: (actor, shot) => prepareActorPose(shots, actor, shot),
  };
}
