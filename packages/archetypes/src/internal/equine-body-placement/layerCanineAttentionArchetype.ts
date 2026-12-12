import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeCanineAttention } from "../../animals/AutoMovieArchetypeCanineAttention";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { prepareQuadrupedFrames } from "../quadruped-placement/prepareQuadrupedFrames";
import type { ICanineAttentionWindow } from "./ICanineAttentionWindow";
import type { IEquineExpressionPosePrepared } from "./IEquineExpressionPosePrepared";
import type { IEquineHeadReachBars } from "./IEquineHeadReachBars";
import type { IEquineHeadReachTurn } from "./IEquineHeadReachTurn";
import { faceEquineHeadReach } from "./faceEquineHeadReach";
import { localEquineExpressionAdmission } from "./localEquineExpressionAdmission";
import { prepareEquineExpressionPose } from "./prepareEquineExpressionPose";
import { prepareLegEquineHeadTrajectory } from "./prepareLegEquineHeadTrajectory";
import { preparePoseEquineExpressionPose } from "./preparePoseEquineExpressionPose";
import { prepareTargetEquineExpressionAdmission } from "./prepareTargetEquineExpressionAdmission";
import { refuseCanineAttentionArchetype as refuse } from "./refuseCanineAttentionArchetype";
import { restEquineHeadTrajectory as equineHeadTrajectoryRest } from "./restEquineHeadTrajectory";

/** Layer attention cues over a dog's ride. */
export function layerCanineAttentionArchetype<Id extends string, D extends string>(
  dog: AutoMovieArchetype<Id, D>,
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  cues: readonly AutoMovieArchetypeCanineAttention.IAttend[],
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
  const record: ReturnType<typeof admitQuadrupedRecord> = admitQuadrupedRecord(dog);
  if (!record.success) return record;
  const species: AutoMovieArchetypeQuadruped.ISpecies = record.value.species;
  if (species.archetype !== "dog")
    return refuse(
      dog,
      "animal",
      dog.archetype,
      "Layer canine attention over a dog.",
    );
  const sorted: AutoMovieArchetypeCanineAttention.IAttend[] = [...cues].sort(
    (p: AutoMovieArchetypeCanineAttention.IAttend, q: AutoMovieArchetypeCanineAttention.IAttend): number => p.from - q.from,
  );
  for (const [index, cue] of sorted.entries()) {
    if (
      cue.to <= cue.from ||
      cue.ease <= 0 ||
      2 * cue.ease > cue.to - cue.from
    )
      return refuse(
        dog,
        "cues",
        index,
        "Give each attention window a positive length and an ease of at most half of it.",
      );
    const next: AutoMovieArchetypeCanineAttention.IAttend | undefined = sorted[index + 1];
    if (next !== undefined && next.from < cue.to)
      return refuse(
        dog,
        "cues",
        index,
        "End one attention window before the next one begins.",
      );
  }
  if (sorted.length === 0) return { success: true, value: ride };

  const framesOf: ReturnType<typeof prepareQuadrupedFrames> =
    prepareQuadrupedFrames(dog, QUADRUPED_SKELETON_BONES);
  const rest: readonly (IAutoMovieTransform | undefined)[] = framesOf(dog);
  const prepared: IEquineExpressionPosePrepared =
    prepareEquineExpressionPose(
      dog,
      species,
      rest,
    );
  const pose: ReturnType<typeof preparePoseEquineExpressionPose> =
    preparePoseEquineExpressionPose(prepared);
  const inverseTrunk: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.inverse(prepared.trunk);
  const still: IEquineHeadReachTurn = equineHeadTrajectoryRest();
  const windows: readonly ICanineAttentionWindow[] = sorted.map(
    (cue: AutoMovieArchetypeCanineAttention.IAttend): ICanineAttentionWindow => ({
      start: cue.from,
      end: cue.to,
      cue,
      aim: prepareTargetEquineExpressionAdmission(cue),
    }),
  );
  const find: (t: number) => ICanineAttentionWindow | undefined =
    AutoMovieEngineKeyframeSearch.prepareFirstContaining(windows);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();

  function at(t: number): AutoMovieArchetypeRide.ISample<Id, D> {
    const base: AutoMovieArchetypeRide.ISample<Id, D> = ride.at(t);
    const hit: ICanineAttentionWindow | undefined = active(t);
    return hit === undefined ? base : attend(base, hit, t);
  }

  /** Read the window strictly between its endpoints. */
  function active(t: number): ICanineAttentionWindow | undefined {
    const hit: ICanineAttentionWindow | undefined = find(t);
    return hit !== undefined && t > hit.start && t < hit.end ? hit : undefined;
  }

  /** Pose a sample inside an active attention window. */
  function attend(
    base: AutoMovieArchetypeRide.ISample<Id, D>,
    hit: ICanineAttentionWindow,
    t: number,
  ): AutoMovieArchetypeRide.ISample<Id, D> {
    const cue: AutoMovieArchetypeCanineAttention.IAttend = hit.cue;
    const current: readonly (IAutoMovieTransform | undefined)[] = framesOf(base.archetype);
    const ratio: number = share(
      Math.min(1, (t - cue.from) / cue.ease, (cue.to - t) / cue.ease),
    );
    const goal: IEquineHeadReachTurn = faceEquineHeadReach(
      bars(current),
      localEquineExpressionAdmission(base, hit.aim(t)),
    );
    const posed: AutoMovieArchetypeRide.IPose<Id, D> = pose(base, current, {
      head: {
        turn: prepareLegEquineHeadTrajectory(still, goal)(ratio),
        share: 1,
      },
      ears: {},
      jaw: 0,
      lip: 0,
      roll: 0,
      tail: { raise: 0, swing: 0 },
    });
    return { ...posed, trajectory: base.trajectory };
  }

  // The neck and head bars of the current sample; the dog's muzzle length
  // does not enter a facing turn.
  function bars(
    current: readonly (IAutoMovieTransform | undefined)[],
  ): IEquineHeadReachBars {
    const neck: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.neck]!;
    const poll: IAutoMovieTransform = current[QUADRUPED_SKELETON_INDEX.head]!;
    return {
      root: neck.translation,
      neck: neck.rotation,
      poll: poll.translation,
      head: poll.rotation,
      muzzle: 0,
      body: AutoMovieEngineQuaternion.multiply(
        current[QUADRUPED_SKELETON_INDEX.trunk]!.rotation,
        inverseTrunk,
      ),
    };
  }

  const instants: AutoMovieArchetypeRide.IRideInstant[] = [
    ...ride.instants,
    ...sorted.flatMap(
      (
        cue: AutoMovieArchetypeCanineAttention.IAttend,
      ): AutoMovieArchetypeRide.IRideInstant[] => [
        { time: cue.from + cue.ease, label: "attendOn" },
        { time: cue.to - cue.ease, label: "attendOff" },
      ],
    ),
  ].sort(
    (
      p: AutoMovieArchetypeRide.IRideInstant,
      q: AutoMovieArchetypeRide.IRideInstant,
    ): number => p.time - q.time,
  );
  const value: AutoMovieArchetypeRide.IRide<Id, D> = {
    plan: ride.plan,
    duration: ride.duration,
    instants,
    at,
    frame: (id: Id, t: number): IAutoMovieTransform => {
      const hit: ICanineAttentionWindow | undefined = active(t);
      if (hit === undefined) return ride.frame(id, t);
      const sample: AutoMovieArchetypeRide.ISample<Id, D> = attend(ride.at(t), hit, t);
      return AutoMovieArchetypeFrame.compose(
        sample.placement,
        sample.archetype.affordance(id).frame,
      );
    },
  };
  return { success: true, value };
}
