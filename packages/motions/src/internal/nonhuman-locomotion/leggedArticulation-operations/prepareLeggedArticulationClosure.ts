import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionChain,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILeggedArticulationClosureGuide } from "./ILeggedArticulationClosureGuide";
import { prepareAdvance } from "./prepareAdvance";
import { prepareLeggedArticulationProjection } from "./prepareLeggedArticulationProjection";
import { between } from "./prepareLeggedArticulationClosure-operations/between";
import { onSpan } from "./prepareLeggedArticulationClosure-operations/onSpan";
import { prepareBend } from "./prepareLeggedArticulationClosure-operations/prepareBend";
import { prepareReachTip } from "./prepareLeggedArticulationClosure-operations/prepareReachTip";

/**
 * The chain's articulation with its tip link's joint on `tip` and the tip
 * link at `rotation`, from guides on an unlocked chain of three links or more.
 * With three, the first two links reach the tip's joint directly. A supplied
 * world bend direction chooses the intermediate joint's side independently
 * of how the parent is tilted. A world attitude can also guide the bent link
 * above the tip while the proximal links change their bend.
 */
export function prepareLeggedArticulationClosure(
  chain: readonly IAutoMovieMotionChain.ILink[],
  side: IAutoMovieVector3,
): (
  parent: IAutoMovieRigidTransform,
  guides: readonly IAutoMovieQuaternion[],
  tip: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  guide?: ILeggedArticulationClosureGuide,
) => IAutoMovieQuaternion[] {
  const n: number = chain.length;
  if (n === 3) return prepareReachTip(chain, side);
  const bent: number = n - 2;
  const first: number = n - 4;
  const offset: IAutoMovieVector3 = chain[n - 1]!.rest.position;
  const project: ReturnType<typeof prepareLeggedArticulationProjection> =
    prepareLeggedArticulationProjection(chain);
  const restTip: IAutoMovieQuaternion = chain[n - 1]!.rest.rotation;
  const inverseTip: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(restTip);
  // The pair's span: the sum and difference of its two links' lengths.
  const upper: number = AutoMovieEngineVector3.length(
    chain[first + 1]!.rest.position,
  );
  const lower: number = AutoMovieEngineVector3.length(
    chain[bent]!.rest.position,
  );
  const near: number = Math.abs(upper - lower);
  const far: number = upper + lower;
  const bending: ReturnType<typeof prepareBend> = prepareBend(
    [chain[first]!, chain[first + 1]!],
    side,
    chain[bent]!.rest.position,
  );
  // Each link's world frame from its parent's, by its rest placement.
  const advances: ReturnType<typeof prepareAdvance>[] = chain.map(
    (link: IAutoMovieMotionChain.ILink): ReturnType<typeof prepareAdvance> =>
      prepareAdvance(link.rest),
  );
  return (
    parent: IAutoMovieRigidTransform,
    guides: readonly IAutoMovieQuaternion[],
    tip: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    guide?: ILeggedArticulationClosureGuide,
  ): IAutoMovieQuaternion[] => {
    const rotations: IAutoMovieQuaternion[] = guides.map(
      (value: IAutoMovieQuaternion, index: number): IAutoMovieQuaternion =>
        project[index]!(value),
    );
    const frames: IAutoMovieRigidTransform[] = [];
    let frame: IAutoMovieRigidTransform = parent;
    for (let j: number = 0; j <= bent; ++j) {
      frame = advances[j]!(frame, rotations[j]!);
      frames.push(frame);
    }
    const base: IAutoMovieRigidTransform =
      first === 0 ? parent : frames[first - 1]!;
    const root: IAutoMovieVector3 = frames[first]!.position;
    let attitude: IAutoMovieQuaternion = guide?.distal ?? frames[bent]!.rotation;
    let target: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      tip,
      AutoMovieEngineQuaternion.rotateVector(attitude, offset),
    );
    // Bring the bent link's origin into the pair's span by turning the bent
    // link about the foot's joint.
    const distance: number = AutoMovieEngineVector3.distance(target, root);
    if (distance > far || distance < near) {
      const moved: IAutoMovieVector3 | null = onSpan(
        root,
        tip,
        target,
        AutoMovieEngineVector3.length(offset),
        distance > far ? far : near,
      );
      if (moved !== null) {
        attitude = AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(
            between(
              AutoMovieEngineVector3.subtract(tip, target),
              AutoMovieEngineVector3.subtract(tip, moved),
            ),
            attitude,
          ),
        );
        target = moved;
      }
    }
    const asked: IAutoMovieQuaternion = terminal(attitude, rotation);
    const allowed: IAutoMovieQuaternion = project[n - 1]!(asked);
    if (allowed !== asked) {
      // If the terminal joint cannot supply the requested sole attitude by
      // itself, take its remaining turn at the previous joint. The sole
      // attitude and plant stay fixed while the proximal pair retargets the
      // preceding origin.
      const changed: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.multiply(
            rotation,
            AutoMovieEngineQuaternion.inverse(allowed),
          ),
          inverseTip,
        ),
      );
      const relocated: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        tip,
        AutoMovieEngineQuaternion.rotateVector(changed, offset),
      );
      const span: number = AutoMovieEngineVector3.distance(relocated, root);
      if (near <= span && span <= far) {
        attitude = changed;
        target = relocated;
      }
    }
    const pair: readonly IAutoMovieQuaternion[] | null = bending(
      [rotations[first]!, rotations[first + 1]!],
      base,
      root,
      target,
      guide?.bend,
    );
    if (pair !== null) {
      rotations[first] = pair[0]!;
      rotations[first + 1] = pair[1]!;
    }
    const carried: IAutoMovieRigidTransform = advances[first + 1]!(
      advances[first]!(base, rotations[first]!),
      rotations[first + 1]!,
    );
    const bentRest: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      carried.rotation,
      chain[bent]!.rest.rotation,
    );
    const bentAsked: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(bentRest),
        attitude,
      ),
    );
    const bentAllowed: IAutoMovieQuaternion = project[bent]!(bentAsked);
    rotations[bent] = bentAllowed;
    rotations[n - 1] = project[n - 1]!(terminal(
      bentAllowed === bentAsked ? attitude : AutoMovieEngineQuaternion.multiply(bentRest, bentAllowed),
      rotation,
    ));
    return rotations;
  };

  function terminal(
    carry: IAutoMovieQuaternion,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieQuaternion {
    return AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(
          AutoMovieEngineQuaternion.multiply(carry, restTip),
        ),
        rotation,
      ),
    );
  }
}
