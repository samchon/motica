import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { EquineBodyPoseLimb } from "../equine-body-placement/EquineBodyPoseLimb";
import type { IEquineBodyPosePrepared } from "../equine-body-placement/IEquineBodyPosePrepared";
import { partEquineModel } from "../equine-body-placement/partEquineModel";
import { pointEquineBodyPose } from "../equine-body-placement/pointEquineBodyPose";
import { radiusEquineBar } from "../equine-body-placement/radiusEquineBar";
import { turnEquineBodyPose } from "../equine-body-placement/turnEquineBodyPose";
import type { IEquineStanceRowsPlan } from "../equine-footing/IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { alongEquineStanceSupport } from "../equine-footing/alongEquineStanceSupport";
import { headingEquineStanceSupport } from "../equine-footing/headingEquineStanceSupport";
import { placedEquineStanceSupport } from "../equine-footing/placedEquineStanceSupport";
import { stillEquineStanceSupport } from "../equine-footing/stillEquineStanceSupport";
import type { IQuadrupedBarrelBar } from "../quadruped-anatomy/IQuadrupedBarrelBar";
import { posedQuadrupedBarrel } from "../quadruped-anatomy/posedQuadrupedBarrel";
import { ZERO } from "../world-axes/ZERO";
import { EQUINE_LIBERTY_CONSTANTS_HUMERUS_DROP } from "./EQUINE_LIBERTY_CONSTANTS_HUMERUS_DROP";
import { EQUINE_LIBERTY_CONSTANTS_STRETCH } from "./EQUINE_LIBERTY_CONSTANTS_STRETCH";
import type { EquineLibertyConstantsEnd } from "./EquineLibertyConstantsEnd";
import type { EquineLibertyConstantsFore } from "./EquineLibertyConstantsFore";
import type { EquineLibertyConstantsTrunk } from "./EquineLibertyConstantsTrunk";
import { kneelEquineLibertyRows } from "./kneelEquineLibertyRows";
import { liftedEquineLibertyRows } from "./liftedEquineLibertyRows";
import { prepareBlendEquineLibertyRows } from "./prepareBlendEquineLibertyRows";
import { segmentsEquineLibertyRows } from "./segmentsEquineLibertyRows";
import { solvePitchEquineLibertyRows } from "./solvePitchEquineLibertyRows";
import { tuckedEquineLibertyRows } from "./tuckedEquineLibertyRows";

/**
 * Plan one liberty row from a state.
 * @param body The prepared solver.
 * @param start The state it starts from.
 * @param cue The row.
 * @returns Its plan, returning to the start.
 */
export function planEquineLibertyRows<Id extends string, D extends string>(
  body: IEquineBodyPosePrepared<Id, D>,
  start: IEquineStanceRowsState,
  cue: AutoMovieArchetypeEquineLibertyCue.Row,
): AutoMovieArchetype.IAdmission<IEquineStanceRowsPlan> {
  const prepared: AutoMovieArchetype.IAdmission<AutoMovieArchetype<Id, D>> = body.solve(
    stillEquineStanceSupport(start),
    AutoMovieArchetypeFrame.upright(ZERO),
  );
  if (!prepared.success) return prepared;
  const standing: AutoMovieArchetype<Id, D> = prepared.value;
  const heading: IAutoMovieQuaternion = headingEquineStanceSupport(start.trunk);
  const forward: IAutoMovieVector3 = alongEquineStanceSupport(start.trunk, {
    x: 0,
    y: 0,
    z: 1,
  });
  function flat(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.subtract(
      body.chains[limb][4]!,
      body.chains[limb][3]!,
    );
  }
  const floor: number =
    start.anchors.leftFore.y - body.sole("leftFore", flat("leftFore"));
  function middle(end: EquineLibertyConstantsEnd): IAutoMovieVector3 {
    return pointEquineBodyPose(
      start.trunk,
      AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(
          body.chains[`left${end}`][0]!,
          body.chains[`right${end}`][0]!,
        ),
        0.5,
      ),
    );
  }
  function pitched(
    degrees: number,
    pivot: IAutoMovieVector3,
  ): AutoMovieArchetypeFrame.IMotion {
    return AutoMovieArchetypeFrame.chain(
      turnEquineBodyPose(degrees, 0, pivot, ZERO, heading),
      start.trunk,
    );
  }
  const target: Record<
    AutoMovieArchetypeQuadrupedBody.Limb,
    EquineBodyPoseLimb
  > = placedEquineStanceSupport(start.anchors);
  let trunk: EquineLibertyConstantsTrunk;
  let tail: number = 0;
  if (cue.kind === "sit") {
    const shoulders: IAutoMovieVector3 = middle("Fore");
    const quarters: IQuadrupedBarrelBar = posedQuadrupedBarrel(
      standing,
      "hindquarters",
    );
    const rear: IAutoMovieVector3 =
      AutoMovieEngineVector3.dot(quarters.from, forward) <
      AutoMovieEngineVector3.dot(quarters.to, forward)
        ? quarters.from
        : quarters.to;

    // The rounded rear end sits on the floor; its level lateral axis leaves the half-depth below its centre.
    const pitch: number = solvePitchEquineLibertyRows(
      AutoMovieEngineVector3.subtract(rear, shoulders),
      forward,
      floor + quarters.section.halfDepth - shoulders.y,
      true,
    );
    trunk = (share: number): AutoMovieArchetypeFrame.IMotion =>
      pitched(pitch * share, shoulders);
    tail = liftedEquineLibertyRows(
      standing,
      start.trunk,
      trunk(1),
      forward,
      floor,
    );
    for (const limb of ["leftHind", "rightHind"] as const)
      target[limb] = tuckedEquineLibertyRows(
        body,
        standing,
        start,
        trunk(1),
        limb,
        forward,
        floor,
      );
  } else {
    const hips: IAutoMovieVector3 = middle("Hind");
    const shoulders: IAutoMovieVector3 = middle("Fore");
    const lengths: readonly number[] = segmentsEquineLibertyRows(
      body.chains.leftFore,
    );
    const kneeling: readonly EquineLibertyConstantsFore[] =
      cue.kind === "kneel"
        ? ["leftFore", "rightFore"]
        : [cue.side === "left" ? "rightFore" : "leftFore"];
    const supports: readonly number[] = kneeling.map(
      (limb: EquineLibertyConstantsFore): number => {
        const bones: (typeof AutoMovieArchetypeQuadrupedBody.BONES)[EquineLibertyConstantsFore] =
          AutoMovieArchetypeQuadrupedBody.BONES[limb];
        const radius: IAutoMovieModelPart = partEquineModel(standing, bones[1]);
        // The radius is upright so only a capsule cap extends below its end.
        // Both distal bars lie flat and need their full radial clearance.
        const cap: number =
          radius.geometry.type === "primitive" &&
          radius.geometry.shape.type === "capsule"
            ? radius.geometry.shape.radius
            : 0;
        return Math.max(
          cap,
          radiusEquineBar(partEquineModel(standing, bones[2])),
          radiusEquineBar(partEquineModel(standing, bones[3])),
        );
      },
    );
    const lying: number = Math.max(...supports);
    const pitch: number = solvePitchEquineLibertyRows(
      AutoMovieEngineVector3.subtract(shoulders, hips),
      forward,
      floor +
        lying +
        lengths[1]! +
        EQUINE_LIBERTY_CONSTANTS_HUMERUS_DROP * lengths[0]! -
        hips.y,
      false,
    );
    trunk = (share: number): AutoMovieArchetypeFrame.IMotion =>
      pitched(pitch * share, hips);
    for (const [index, limb] of kneeling.entries())
      target[limb] = kneelEquineLibertyRows(
        body,
        trunk(1),
        limb,
        forward,
        floor + supports[index]!,
        -1,
      );
    if (cue.kind === "bow") {
      const limb: EquineLibertyConstantsFore = `${cue.side}Fore`;
      const shoulder: IAutoMovieVector3 = pointEquineBodyPose(
        trunk(1),
        body.chains[limb][0]!,
      );
      const reach: number =
        EQUINE_LIBERTY_CONSTANTS_STRETCH *
        segmentsEquineLibertyRows(body.chains[limb]).reduce(
          (sum: number, length: number): number => sum + length,
          0,
        );
      const ground: number = start.anchors[limb].y;
      const ahead: number = Math.sqrt(
        Math.max(0, reach * reach - (shoulder.y - ground) ** 2),
      );
      target[limb] = {
        kind: "placed",
        anchor: {
          ...AutoMovieEngineVector3.addScaled(shoulder, forward, ahead),
          y: ground,
        },
        fold: 0,
      };
    }
  }
  const value: IEquineStanceRowsPlan = {
    cue,
    start,
    end: start,
    keys: [0.5, 1],
    events: [{ label: `${cue.kind}On`, entry: true, time: 1 }],
    goal: prepareBlendEquineLibertyRows(body, start, trunk, target, tail),
  };
  return { success: true, value };
}
