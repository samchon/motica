import {
  AutoMovieEngineGravity,
  AutoMovieEngineMotionSecondary,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSecondaryChain,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IQuadrupedWorldPosePose } from "../quadruped-placement/IQuadrupedWorldPosePose";
import type { IQuadrupedWorldPosePrepared } from "../quadruped-placement/IQuadrupedWorldPosePrepared";
import { QuadrupedWorldPose } from "../quadruped-placement/QuadrupedWorldPose";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";
import type { IQuadrupedTailBar } from "./IQuadrupedTailBar";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";
import { QUADRUPED_TAIL_DAMPING } from "./QUADRUPED_TAIL_DAMPING";
import type { IQuadrupedTailFollow } from "./IQuadrupedTailFollow";
import { readQuadrupedTailBars } from "./readQuadrupedTailBars";

/**
 * Prepare a ride's tail to follow through: the tail swings about its dock
 * behind the hindquarters, lagging a start, swinging forward at a halt,
 * outward in a turn and under the trunk's bob and the pelvis's turn, instead
 * of riding rigidly with the hindquarters.
 *
 * The tail is its caudal bars from the dock out in the neutral model, one
 * chain hung from the hindquarters' displayed frame and driven by that frame's
 * acceleration (`AutoMovieEngineMotionSecondary`). Each bar swings as its own
 * stretch of a uniform rod hung from the dock: between `a` and `b` metres from
 * the dock, `ω² = g ((a + b) / 2) / ((b³ - a³) / 3 (b - a))`, which is
 * `3 g / 2 L` for a whole tail of length `L`, so the bars farther out answer
 * more slowly and the tail curves from the dock to its far end. Every bar's
 * damping ratio is `DAMPING`. A plane through the dock, its normal toward the
 * hindquarters' rear, stands for the buttocks and the hind legs: no bar's far
 * end swings forward of the dock's vertical.
 * @param animal The source animal in its neutral pose.
 * @param species The animal's species, which names its carriers.
 * @param quarters The hindquarters' displayed world frame at a second,
 * as the motion carrying the neutral model's points to the world.
 * @param duration The ride's last second.
 * @returns The posed model with its tail swung at a second, or none for an
 * animal without its caudal bars or a ride without duration.
 */
export function followQuadrupedTail<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  species: AutoMovieArchetypeQuadruped.ISpecies,
  quarters: (t: number) => IAutoMovieResult<IAutoMovieTransform, IAutoMovieArchetypeError, null>,
  duration: number,
): IAutoMovieResult<IQuadrupedTailFollow<Id, D> | undefined, IAutoMovieArchetypeError, IQuadrupedTailFollow<Id, D> | null> {
  const bars: IQuadrupedTailBar[] | undefined = readQuadrupedTailBars(
    animal.parts,
  )?.(animal.parts);
  if (bars === undefined || duration <= 0) return { success: true, value: undefined };
  const dock: IAutoMovieVector3 = bars[0]!.base;
  let reach: number = 0;
  const joints: IAutoMovieSecondaryChain.IJoint[] = bars.map(
    (bar: IQuadrupedTailBar): IAutoMovieSecondaryChain.IJoint => {
      const a: number = reach;
      const b: number = (reach += AutoMovieEngineVector3.distance(bar.base, bar.tip));
      return {
        tip: bar.tip,
        frequency:
          Math.sqrt(
            (AutoMovieEngineGravity.STANDARD * ((a + b) / 2) * 3 * (b - a)) /
              (b ** 3 - a ** 3),
          ) /
          (2 * Math.PI),
        damping: QUADRUPED_TAIL_DAMPING,
        gravity: 0,
        radius: 0,
      };
    },
  );
  const prepared: AutoMovieEngineMotionSecondary.IObservedResult<IAutoMovieArchetypeError> =
    AutoMovieEngineMotionSecondary.prepareObserved({
      root: dock,
      joints,
      observeAnchor: quarters,
      colliders: (
        _t: number,
        at: IAutoMovieTransform,
      ): readonly IAutoMovieSecondaryChain.ICollider[] => {
        return [
          {
            type: "plane",
            point: AutoMovieArchetypeFrame.point(at, dock),
            normal: AutoMovieEngineVector3.scale(
              AutoMovieArchetypeFrame.axis(at, "z"),
              -1,
            ),
          },
        ];
      },
      start: 0,
      end: duration,
    });
  const warnings: IAutoMovieArchetypeError[] = (prepared.warnings ?? []).filter(
    (finding): finding is IAutoMovieArchetypeError => finding.domain === "archetype",
  );
  const errors: IAutoMovieArchetypeError[] = [];
  if (!prepared.success)
    for (const finding of prepared.errors) {
      if (finding.domain !== "archetype") throw new Error(finding.reason, { cause: finding });
      errors.push(finding);
    }
  if (prepared.value === null) return { success: false, value: null, errors, warnings };
  const chain: AutoMovieEngineMotionSecondary.IObservedPrepared = prepared.value;
  const pose: IQuadrupedWorldPosePrepared<Id, D> = QuadrupedWorldPose(
    animal,
    ofQuadrupedCarriage(animal, species),
  );
  const value: IQuadrupedTailFollow<Id, D> = { end: chain.end, sample };
  return prepared.success
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };

  function sample(
    model: AutoMovieArchetype<Id, D>,
    at: IAutoMovieTransform,
    t: number,
    anchor: IAutoMovieTransform,
  ): AutoMovieArchetype<Id, D> {
    const segments: IAutoMovieSecondaryChain.ISegment[] = chain.sample(t, anchor).segments;
    const current: IQuadrupedWorldPosePose = pose.read(model, at);
    const local: (IAutoMovieQuaternion | undefined)[] = [...current.local];
    // The unswung world rotation of the bar each caudal bar hangs from, and that bar's swing.
    let carried: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      current.root.rotation,
      current.local[QUADRUPED_SKELETON_INDEX.hindquarters]!,
    );
    let above: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    AutoMovieArchetypeQuadrupedBody.TAIL.forEach(
      (bone: AutoMovieArchetypeQuadrupedBody.Bone, k: number): void => {
        const index: number = QUADRUPED_SKELETON_INDEX[bone];
        const swing: IAutoMovieQuaternion = segments[k]!.swing;
        // The bar's world swing past the one above it, taken into that bar's carried frame, turns it about its own joint.
        local[index] = AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.multiply(
              AutoMovieEngineQuaternion.inverse(carried),
              AutoMovieEngineQuaternion.multiply(
                AutoMovieEngineQuaternion.inverse(above),
                swing,
              ),
            ),
            carried,
          ),
          current.local[index]!,
        );
        carried = AutoMovieEngineQuaternion.multiply(carried, current.local[index]!);
        above = swing;
      },
    );
    return pose.emit({ root: current.root, local }, at);
  }
}
