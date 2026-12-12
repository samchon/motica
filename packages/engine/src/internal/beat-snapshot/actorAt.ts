import {
  IAutoMovieBeatEndActorState,
  IAutoMovieSceneNode,
  IAutoMovieTransform,
} from "@automovie/interface";

import { prepareBakedTransform } from "../film-shared/prepareBakedTransform";
import type { IAuthoredMotion } from "./IAuthoredMotion";
import type { IBeatSnapshotContext } from "./IBeatSnapshotContext";
import type { IPerformanceEntry } from "./IPerformanceEntry";
import type { IWorldOverride } from "./IWorldOverride";
import { actorState } from "./actorState";
import { prepareBakedVelocity } from "./prepareBakedVelocity";

/**
 * One scene actor's state: sampled when it plays a motion, held otherwise.
 */
export function actorAt(
  context: IBeatSnapshotContext,
  node: IAutoMovieSceneNode,
): IAutoMovieBeatEndActorState {
  const performed: IPerformanceEntry | undefined =
    context.performanceByNode.get(node.id);
  const motionId: string | null =
    performed === undefined ? node.motion : performed.performance.motion;
  const localTime: number =
    performed === undefined
      ? context.instant
      : Math.max(0, context.instant - performed.performance.startOffset);
  const bakedTransform: IAutoMovieTransform | null = context.bakedNodes.has(
    node.id,
  )
    ? prepareBakedTransform(context.keys, node.id)(context.channels)
    : null;
  const world: IWorldOverride | null =
    bakedTransform === null
      ? null
      : {
          transform: bakedTransform,
          rootVelocity: prepareBakedVelocity(context.keys, node.id)(
            context.channels,
            context.channelsAt,
            context.instant,
            Math.max(0, performed?.performance.startOffset ?? 0),
          ),
        };
  const motion: IAuthoredMotion | undefined =
    motionId === null ? undefined : context.motionById.get(motionId);
  if (motionId !== null && motion === undefined)
    throw new Error(`motion "${motionId}" was not provided`);
  return actorState({
    node,
    motion:
      motionId === null || motion === undefined
        ? null
        : { id: motionId, clip: motion.motion },
    localTime,
    pose:
      motion === undefined
        ? node.pose
        : motion.sample(localTime),
    mount: context.mountByNode.get(node.id) ?? null,
    plants: context.plantsByNode.get(node.id),
    world,
  });
}
