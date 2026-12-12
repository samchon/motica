import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IQuadrupedWorldPosePose } from "../quadruped-placement/IQuadrupedWorldPosePose";
import type { IQuadrupedCarriageOfResult } from "../quadruped-placement/IQuadrupedCarriageOfResult";
import type { IQuadrupedWorldPosePrepared } from "../quadruped-placement/IQuadrupedWorldPosePrepared";
import { QuadrupedWorldPose } from "../quadruped-placement/QuadrupedWorldPose";
import type { IQuadrupedTailBar } from "./IQuadrupedTailBar";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";
import { drapeQuadrupedTail } from "./drapeQuadrupedTail";
import { readQuadrupedTailBars } from "./readQuadrupedTailBars";

/**
 * Prepare the carry of a posed model's tail over the footing beneath it, so a
 * tail the ground reaches drapes over it (`drapeQuadrupedTail`).
 * @param animal The source animal in its neutral pose.
 * @param carriers The source animal's admitted carrier layout.
 * @param footing The prepared footing.
 * @returns The reader of a posed model and its world placement: the model,
 * its tail turned when it would enter the footing, else unchanged.
 */
export function prepareCarryQuadrupedTail<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  carriers: IQuadrupedCarriageOfResult,
  footing: AutoMovieArchetypeQuadrupedFooting.IPlan,
): (
  model: AutoMovieArchetype<Id, D>,
  placement: IAutoMovieTransform,
) => AutoMovieArchetype<Id, D> {
  // The caudal bars, found once; every posed model keeps the parts in order.
  const read: ReturnType<typeof readQuadrupedTailBars> = readQuadrupedTailBars(
    animal.parts,
  );
  const prepared: IQuadrupedWorldPosePrepared<Id, D> = QuadrupedWorldPose(
    animal,
    carriers,
  );
  return carry;

  function carry(
    model: AutoMovieArchetype<Id, D>,
    placement: IAutoMovieTransform,
  ): AutoMovieArchetype<Id, D> {
    const bars: IQuadrupedTailBar[] | undefined = read?.(model.parts);
    if (bars === undefined) return model;
    // The chain's joints in the world: the dock, then each bar's far end.
    const points: IAutoMovieVector3[] = [
      bars[0]!.base,
      ...bars.map((bar: IQuadrupedTailBar): IAutoMovieVector3 => bar.tip),
    ].map(
      (point: IAutoMovieVector3): IAutoMovieVector3 =>
        AutoMovieArchetypeFrame.point(placement, point),
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      placement.rotation,
      { x: 1, y: 0, z: 0 },
    );
    const rearward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      placement.rotation,
      { x: 0, y: 0, z: -1 },
    );
    const turns: number[] = drapeQuadrupedTail(
      points,
      bars.map((bar: IQuadrupedTailBar): number => bar.radius),
      axis,
      rearward,
      footing.surfaceAt,
    );
    if (turns.every((turn: number): boolean => turn === 0)) return model;

    // Each turn is the bar's parent-local rotation, so the rig turns it about its own joint; turns about one axis commute.
    const pose: IQuadrupedWorldPosePose = prepared.read(model, placement);
    const local: (IAutoMovieQuaternion | undefined)[] = [...pose.local];
    let carried: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      pose.root.rotation,
      pose.local[QUADRUPED_SKELETON_INDEX.hindquarters]!,
    );
    AutoMovieArchetypeQuadrupedBody.TAIL.forEach(
      (bone: AutoMovieArchetypeQuadrupedBody.Bone, k: number): void => {
        const index: number = QUADRUPED_SKELETON_INDEX[bone];
        local[index] = AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.multiply(
              AutoMovieEngineQuaternion.inverse(carried),
              AutoMovieEngineQuaternion.prepareAxisAngle(axis)(
                (turns[k]! * 180) / Math.PI,
              ),
            ),
            carried,
          ),
          pose.local[index]!,
        );
        carried = AutoMovieEngineQuaternion.multiply(carried, pose.local[index]!);
      },
    );
    return prepared.emit({ root: pose.root, local }, placement);
  }
}
