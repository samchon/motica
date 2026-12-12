import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { findCompiledActor } from "./findCompiledActor";
import { prepareActorSpatialReader } from "./prepareActorSpatialReader";

/** Bind a summary of an actor's root and pose at shot-local seconds. */
export function prepareActorPose(
  shots: ReadonlyMap<string, IAutoMovieCompiledShotSource>,
  actor: string,
  shotId: string | undefined,
): (t: number) => IAutoMovieResult<Record<string, number | string | boolean>, IAutoMovieGeometryError, null> {
  const found = findCompiledActor(
    shots,
    actor,
    shotId,
  );
  if (!found.success) return () => found;
  const reading = prepareActorSpatialReader(found.value);
  return (t: number) => {
    const sampled = reading.sample(t);
    if (!sampled.success) return sampled;
    const spatial = sampled.value;
    return {
      success: true,
      value: {
        shot: found.value.compiled.shot.id,
        actor,
        held: reading.held,
        rootX: spatial.position.x,
        rootY: spatial.position.y,
        rootZ: spatial.position.z,
        jointCount: spatial.pose.joints.length,
      },
    };
  };
}
