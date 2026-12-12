import type {
  IAutoMovieArchetypeError,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { tailEquineBankArchetype } from "../equine-body-placement/tailEquineBankArchetype";
import { prepareCarryQuadrupedTail } from "../quadruped-anatomy/prepareCarryQuadrupedTail";
import type { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { prepareQuadrupedFootingArchetype } from "../quadruped-footing/prepareQuadrupedFootingArchetype";
import type { QuadrupedCornerClear } from "../quadruped-placement/QuadrupedCornerClear";
import type { IQuadrupedCarriageOfResult } from "../quadruped-placement/IQuadrupedCarriageOfResult";
import { ofQuadrupedCorner } from "../quadruped-placement/ofQuadrupedCorner";
import type { EquineFootworkLimbGoal } from "./EquineFootworkLimbGoal";
import type { IEquineFootworkPlan } from "./IEquineFootworkPlan";
import type { IEquineRideTerrainTerrain } from "./IEquineRideTerrainTerrain";
import { prepareEquineFootwork } from "./prepareEquineFootwork";
import { prepareLimbGoalEquineFootwork } from "./prepareLimbGoalEquineFootwork";

/**
 * Prepare a ride's techniques and terrain.
 * @param animal The source animal in its neutral pose.
 * @param species The animal's species.
 * @param trajectory The ride's trajectory.
 * @param plan The trajectory plan.
 * @param gait The ride's fixed gait, if any.
 * @param rig The animal's admitted joints.
 * @returns The terrain or the original footwork or footing finding.
 */
export function prepareEquineRideTerrain<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  species: AutoMovieArchetypeQuadruped.ISpecies,
  trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  gait: AutoMovieArchetypeQuadrupedGait.Gait | undefined,
  rig: ReturnType<typeof readQuadrupedJoints>,
  fixedFooting: boolean,
  carriers: IQuadrupedCarriageOfResult,
): AutoMovieArchetype.IAdmission<IEquineRideTerrainTerrain<Id, D>> {
  const techniques: AutoMovieArchetype.IAdmission<IEquineFootworkPlan> = prepareEquineFootwork(
    species.archetype,
    trajectory,
    plan,
    gait,
    {
      leftFore: rig.limbs.leftFore[4]!,
      rightFore: rig.limbs.rightFore[4]!,
      leftHind: rig.limbs.leftHind[4]!,
      rightHind: rig.limbs.rightHind[4]!,
    },
    {
      leftFore: { ...rig.limbs.leftFore[4]!, z: rig.limbs.leftFore[0]!.z },
      rightFore: { ...rig.limbs.rightFore[4]!, z: rig.limbs.rightFore[0]!.z },
      leftHind: { ...rig.limbs.leftHind[4]!, z: rig.limbs.leftHind[0]!.z },
      rightHind: { ...rig.limbs.rightHind[4]!, z: rig.limbs.rightHind[0]!.z },
    },
    rig.limbs.leftFore[0]!.y - rig.limbs.leftFore[4]!.y,
    tailEquineBankArchetype(animal.parts),
  );
  if (!techniques.success) return techniques;
  const footwork: IEquineFootworkPlan = techniques.value;
  const terrain = prepareQuadrupedFootingArchetype(
    species.archetype,
    trajectory.footing,
    footwork.slide !== undefined,
    animal,
  );
  if (!terrain.success) return terrain;
  const ground: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined = terrain.value;
  const corner: QuadrupedCornerClear = ofQuadrupedCorner(trajectory.footing);
  function mover(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): (point: IAutoMovieVector3) => IAutoMovieVector3 {
    const chain: readonly IAutoMovieVector3[] = rig.limbs[limb];
    const pastern: number = Math.hypot(
      chain[4]!.x - chain[3]!.x,
      chain[4]!.y - chain[3]!.y,
      chain[4]!.z - chain[3]!.z,
    );
    return (point: IAutoMovieVector3): IAutoMovieVector3 =>
      corner(point, pastern);
  }
  function prepareGoal(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): EquineFootworkLimbGoal {
    return prepareLimbGoalEquineFootwork(
      footwork,
      limb.endsWith("Fore"),
      rig.limbs[limb][4]!,
      rig.limbs[limb][0]!,
      ground,
      fixedFooting,
    );
  }
  // Only a banked or scrambling ride over prepared ground carries its tail.
  const carry:
    | ((
        model: AutoMovieArchetype<Id, D>,
        placement: IAutoMovieTransform,
        notice?: (finding: IAutoMovieArchetypeError) => void,
      ) => AutoMovieArchetype<Id, D>)
    | undefined =
    ground !== undefined && footwork.bank.length + footwork.scramble.length > 0
      ? prepareCarryQuadrupedTail(animal, carriers, ground)
      : undefined;
  const value: IEquineRideTerrainTerrain<Id, D> = {
    footwork,
    ground,
    clear: {
      leftFore: mover("leftFore"),
      rightFore: mover("rightFore"),
      leftHind: mover("leftHind"),
      rightHind: mover("rightHind"),
    },
    goal: {
      leftFore: prepareGoal("leftFore"),
      rightFore: prepareGoal("rightFore"),
      leftHind: prepareGoal("leftHind"),
      rightHind: prepareGoal("rightHind"),
    },
    tail: (
      model: AutoMovieArchetype<Id, D>,
      placement: IAutoMovieTransform,
    ): AutoMovieArchetype<Id, D> =>
      carry === undefined ? model : carry(model, placement),
  };
  return { ...terrain, value };
}
