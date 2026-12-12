import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { EquineBodyPoseLimb } from "./EquineBodyPoseLimb";
import type { IEquineBodyPoseGoal } from "./IEquineBodyPoseGoal";

/**
 * One equid's rest data and its solver.
 */
export interface IEquineBodyPosePrepared<Id extends string, D extends string> {
  /**
   * Each limb's five rest joints, shoulder or hip to terminal endpoint, rest
   * model space.
   */
  chains: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>
  >;

  /**
   * The rest model's centre of mass.
   */
  centre: IAutoMovieVector3;

  /**
   * The trunk bar's rest frame.
   */
  trunk: IAutoMovieTransform;

  /**
   * Each limb's five posed joints in the trunk's frame (rest model space).
   */
  chain(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    trunk: AutoMovieArchetypeFrame.IMotion,
    state: EquineBodyPoseLimb,
  ): readonly IAutoMovieVector3[];

  /**
   * How far a limb's terminal part reaches below its endpoint when its bar
   * points along a direction.
   */
  sole(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
    direction: IAutoMovieVector3,
  ): number;

  /**
   * The posed equid in model space or the limb and floor findings.
   */
  solve(
    goal: IEquineBodyPoseGoal,
    placement: IAutoMovieTransform,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>>;
}
