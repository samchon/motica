import {
  IAutoMovieMotion,
  IAutoMovieScene,
  IAutoMovieSubjectBox,
  IAutoMovieTransform,
  IAutoMovieVector3,
  type IAutoMovieSampledChannel,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
} from "@automovie/interface";

import { foldRoot } from "../beat-snapshot/foldRoot";
import { prepareSampleRoot } from "../keyframes/motionSampling";
import { channelKey } from "../scene-graph/resolve/channelKey";
import type { IMeasuredObstacle } from "./IMeasuredObstacle";
import { clearanceFinding } from "./clearanceFinding";
import { isFiniteClearanceBox } from "./isFiniteClearanceBox";

/**
 * Prepare the box around a moving node's current root that holds its
 * deformation radius scaled by its largest absolute scale component. The
 * channels are those of a clip sequence's `keys`, read by place.
 */
export function prepareMovingBounds(
  obstacle: IMeasuredObstacle,
  actorMotion: IAutoMovieMotion | undefined,
  keys: readonly string[],
): (
  sampled: readonly (IAutoMovieSampledChannel | undefined)[],
  t: number,
) => IAutoMovieResult<IAutoMovieSubjectBox, IAutoMovieConstraintError, null> {
  const node: IAutoMovieScene["nodes"][number] = obstacle.node;
  const rootAt: ((t: number) => IAutoMovieTransform | null) | undefined =
    actorMotion === undefined ? undefined : prepareSampleRoot(actorMotion);
  const translationAt: number = keys.indexOf(
    channelKey({
      kind: "node",
      node: node.id,
      path: "translation",
    }),
  );
  const scaleAt: number = keys.indexOf(
    channelKey({
      kind: "node",
      node: node.id,
      path: "scale",
    }),
  );
  return (
    sampled: readonly (IAutoMovieSampledChannel | undefined)[],
    t: number,
  ): IAutoMovieResult<IAutoMovieSubjectBox, IAutoMovieConstraintError, null> => {
    const base: IAutoMovieTransform =
      rootAt === undefined
        ? node.transform
        : foldRoot(node.transform, rootAt(t));
    const translation: number[] | undefined = sampled[translationAt]?.value;
    const scale: number[] | undefined = sampled[scaleAt]?.value;
    const center: IAutoMovieVector3 =
      translation === undefined
        ? base.translation
        : { x: translation[0]!, y: translation[1]!, z: translation[2]! };
    const factor: number =
      scale === undefined
        ? Math.max(
            Math.abs(base.scale.x),
            Math.abs(base.scale.y),
            Math.abs(base.scale.z),
          )
        : Math.max(
            Math.abs(scale[0]!),
            Math.abs(scale[1]!),
            Math.abs(scale[2]!),
          );
    const radius: number = obstacle.radius * factor;
    const bounds: IAutoMovieSubjectBox = {
      min: { x: center.x - radius, y: center.y - radius, z: center.z - radius },
      max: { x: center.x + radius, y: center.y + radius, z: center.z + radius },
    };
    if (!isFiniteClearanceBox(bounds))
      return { success: false, value: null, errors: [{
        ...clearanceFinding("range", `$staged.scene.nodes[${obstacle.nodeIndex}].transform`,
          { center, radius }, `camera clearance world bounds for obstacle "${node.id}" overflow`,
          "Reduce the obstacle's sampled translation or scale."),
        location: { subject: node.id, filmTime: t },
      }] };
    return { success: true, value: bounds };
  };
}
