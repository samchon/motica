import type {
  IAutoMovieHingedArmSwivel,
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMoviePose,
  IAutoMoviePrepareJointRotationProjection,
  IAutoMovieQuaternion,
  IAutoMovieResolvedJointAngles,
  IAutoMovieRestFrame,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelNear,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineDefaultJointAxes } from "../../../kinematics/AutoMovieEngineDefaultJointAxes";
import { AutoMovieEngineHingedArmSwivel } from "../../../kinematics/AutoMovieEngineHingedArmSwivel";
import { AutoMovieEngineKinematicsJointRotation } from "../../../kinematics/AutoMovieEngineKinematicsJointRotation";
import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionKinematics } from "../../../motion/AutoMovieEngineMotionKinematics";
import { AutoMovieEnginePlantResidualEpsilon } from "../../../motion/AutoMovieEnginePlantResidualEpsilon";
import type { AutoMovieEngineChainContinuationObserver } from "../../../motion/AutoMovieEngineChainContinuationObserver";
import { AutoMovieEngineRomTolerance } from "../../../rom/AutoMovieEngineRomTolerance";
import type { IWorkspace as IPrepareChainFitWorkspace } from "../../motion-chain/prepare-chain-fit/IWorkspace";
import type { IFrames as IPrepareResolvePreparedChainFramesFrames } from "../../motion-chain/prepare-resolve-prepared-chain-frames/IFrames";
import { prepareResolvePreparedChainFrames } from "../../motion-chain/prepareResolvePreparedChainFrames";
import { readHingeRange } from "../readHingeRange";
import type { IContinueHingedOrientationRange } from "./IContinueHingedOrientationRange";
import type { IOriented } from "./IOriented";
import { conjugate } from "./conjugate";
import { prepareSamePole } from "./prepareSamePole";

/**
 * Continue an explicit constrained curve through orientation-exact swivel
 * roots. The ordinary public cold scorer is unchanged. This policy requires a
 * hinged lower joint without distal twist, a native two-axis box effector, an
 * explicit pole and no reference/weight, strain or obstruction. A source owner
 * must actually admit its complete immutable source before calling it.
 *
 * A fixed hinge branch gives upper(psi)=U_cos(psi/2)+V_sin(psi/2). Removing the
 * actual fixed parent/lower/rest factors gives the requested effector's same
 * half-angle family. Two-axis rank-one intersection proposes at most two
 * swivels. Each is lifted into the existing near bracket and independently
 * clamped, oriented and checked through actual FK, ROM and requested pole side.
 * An ambiguous equal-distance branch declines. The deterministic curve owner
 * still checks phase events and actual continuity.
 * Parameter workspace: The actually admitted source and fixed clinical rig.
 * Returns: A reader of the independently verified current oriented pose/seed, or
 * null for ordinary near/cold fallback, by the current model-metre point, the
 * explicit curve's deterministic branch and degree swivel bracket and optional
 * actual root-trial/accepted observations, which never change admission and
 * release with the call.
 */
export function prepareContinueHingedOrientation(
  workspace: IPrepareChainFitWorkspace,
): (
  point: IAutoMovieVector3,
  near: IAutoMovieSwivelNear,
  observe?: AutoMovieEngineChainContinuationObserver,
) => IAutoMovieSeededChainFit | null {
  const { prepared, props, rig }: IPrepareChainFitWorkspace = workspace;
  if (
    prepared === null ||
    props.effectorRotation === undefined ||
    props.obstruction !== undefined ||
    props.strain !== undefined ||
    props.referencePose !== undefined ||
    props.referenceWeight !== undefined ||
    props.bend === undefined ||
    prepared.lowerDomain.constraint === null ||
    prepared.lowerDomain.constraint.abduction !== null
  )
    return (): null => null;
  const { chain } = props;
  const lowerBasis: IAutoMovieJointAxes = rig.basis(
    chain.lower,
    "decomposeJointRotation axes",
  );
  if (lowerBasis.twistPlacement === "distal") return (): null => null;
  const swivelCandidates:
    | IAutoMoviePrepareJointRotationProjection.IProjector["swivelCandidates"]
    | undefined = rig.effectorProjection().swivelCandidates;
  if (swivelCandidates === undefined) return (): null => null;
  const rawAxes: IAutoMovieJointAxes =
    props.jointAxes?.[chain.lower] ?? AutoMovieEngineDefaultJointAxes;
  const range: IContinueHingedOrientationRange | null = rig.hingeRange(
    (): IContinueHingedOrientationRange | null =>
      readHingeRange(props, prepared, rawAxes, lowerBasis),
  );
  const geometry: IAutoMovieHingedArmSwivel.IPrepared | null =
    rig.hingedGeometry();
  if (geometry === null) return (): null => null;
  const lowerFrame: IAutoMovieRestFrame | undefined =
    props.restFrames?.[chain.lower];
  const decomposeLower: (
    q: IAutoMovieQuaternion,
  ) => IAutoMovieResolvedJointAngles =
    AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation(
      lowerBasis,
      lowerFrame,
      prepared.lowerDomain,
    );
  const composeLower: AutoMovieEngineKinematicsJointRotation.IComposer =
    AutoMovieEngineKinematicsJointRotation.prepareJointToQuaternionOnBasis(
      lowerBasis,
      lowerFrame,
    );
  const decomposeUpper: (
    q: IAutoMovieQuaternion,
  ) => IAutoMovieResolvedJointAngles =
    AutoMovieEngineKinematicsJointRotation.prepareDecomposeJointRotation(
      rig.basis(chain.upper, "decomposeJointRotation axes"),
      props.restFrames?.[chain.upper],
      prepared.upperDomain,
    );
  const restInverse: IAutoMovieQuaternion = rig.effectorRestInverse();
  const middleInverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    prepared.lowerRotation,
  );
  const right: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.inverse(prepared.upper.worldRotation),
    props.effectorRotation,
  );
  const wanted: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
    props.effectorRotation,
  );
  const frames: (joints: readonly IAutoMovieJointPose[]) => IPrepareResolvePreparedChainFramesFrames =
    prepareResolvePreparedChainFrames({
      prepared,
      jointAxes: props.jointAxes,
      restFrames: props.restFrames,
      rig,
    }).frames;
  const overshootUpper: (joint: IAutoMovieJointPose) => number = rig.overshoot(
    chain.upper,
  );
  const overshootLower: (joint: IAutoMovieJointPose) => number = rig.overshoot(
    chain.lower,
  );
  const overshootEffector: (joint: IAutoMovieJointPose) => number =
    rig.overshoot(chain.effector);
  const exceeds = (joint: IAutoMovieJointPose): boolean =>
    (joint.bone === chain.upper &&
      overshootUpper(joint) > AutoMovieEngineRomTolerance) ||
    (joint.bone === chain.lower &&
      overshootLower(joint) > AutoMovieEngineRomTolerance) ||
    (joint.bone === chain.effector &&
      overshootEffector(joint) > AutoMovieEngineRomTolerance);
  const preparePole: (
    point: IAutoMovieVector3,
  ) => (knee: IAutoMovieVector3) => boolean = prepareSamePole(
    prepared.upper.worldPosition,
    props.bend,
  );
  return (
    point: IAutoMovieVector3,
    near: IAutoMovieSwivelNear,
    observe?: AutoMovieEngineChainContinuationObserver,
  ): IAutoMovieSeededChainFit | null => {
    const target: IAutoMovieHingedArmSwivel.IPreparedTarget = geometry.target(
      point,
      range ?? undefined,
    );
    if (target.harmonic === undefined) return null;
    const branches: IAutoMovieHingedArmSwivel.IStop[] | null =
      target.branches();
    if (branches === null) return null;
    const branch: number = Math.min(near.branch, branches.length - 1);
    const stop: IAutoMovieHingedArmSwivel.IStop = branches[branch]!;
    if (stop.shortfall !== 0) return null;
    const harmonic: IAutoMovieHingedArmSwivel.IHarmonic = target.harmonic(
      stop.theta,
    );
    const lower: IAutoMovieJointPose = workspace.clampLower({
      bone: chain.lower,
      ...decomposeLower(harmonic.lower),
    });
    const left: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      restInverse,
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(composeLower(lower)),
        middleInverse,
      ),
    );
    const cosine: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.multiply(left, conjugate(harmonic.cosine)),
      right,
    );
    const sine: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.multiply(left, conjugate(harmonic.sine)),
      right,
    );
    const proposed: IAutoMoviePrepareJointRotationProjection.ISwivelCandidates =
      swivelCandidates(cosine, sine);
    if (proposed === null) return null;
    const angles: readonly number[] =
      proposed === "all" ? [near.swivel] : proposed;
    const poseAt: (
      swivel: number,
    ) => AutoMovieEngineHingedArmSwivel.IPoseResult = harmonic.pose();
    const samePole: (knee: IAutoMovieVector3) => boolean = preparePole(point);
    let best: IOriented | null = null;
    let trials: number = 0;
    let accepted: number = 0;
    for (const angle of angles) {
      const delta: number = AutoMovieEngineMath.wrapDegrees(
        angle - near.swivel,
      );
      if (Math.abs(delta) >= AutoMovieEngineHingedArmSwivel.reach(near))
        continue;
      const swivel: number = delta === 0 ? near.swivel : near.swivel + delta;
      trials++;
      observe?.("orientationRootTrial");
      const upper: IAutoMovieJointPose = workspace.clampUpper({
        bone: chain.upper,
        ...decomposeUpper(poseAt(swivel).upper),
      });
      const pose: IAutoMoviePose = workspace.orient(
        workspace.pose(upper, lower),
        near,
      );
      const resolved: IPrepareResolvePreparedChainFramesFrames = frames(
        pose.joints,
      );
      if (
        AutoMovieEngineVector3.distance(
          resolved.effector.worldPosition,
          point,
        ) >= AutoMovieEnginePlantResidualEpsilon ||
        (AutoMovieEngineQuaternion.angleAfterNormalize(
          resolved.effector.worldRotation,
          wanted,
        ) *
          180) /
          Math.PI >
          AutoMovieEngineRomTolerance
      )
        continue;
      if (pose.joints.some(exceeds)) continue;
      if (!samePole(resolved.lower.worldPosition)) continue;
      accepted++;
      const distance: number = Math.abs(delta);
      if (best !== null && distance === best.distance && best.swivel !== swivel)
        return null;
      if (best === null || distance < best.distance)
        best = { pose, swivel, distance };
    }
    if (best === null) return null;
    // The mid joint takes no distal twist, so the pose keeps the clamped record.
    const { twist } = lower;
    const result: IAutoMovieSeededChainFit &
      AutoMovieEngineMotionKinematics.IOrientationRooted = {
      pose: best.pose,
      seed: {
        branch,
        swivel: best.swivel,
        ...(typeof twist === "number" ? { twist } : {}),
      },
      ...(proposed !== "all" && accepted === 1
        ? {
            rooted: {
              branch,
              swivel: best.swivel,
              proposals: proposed.length,
              trials,
              accepted,
            },
          }
        : {}),
    };
    observe?.("orientationRootAccepted");
    return result;
  };
}
