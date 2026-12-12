import {
  type AutoMovieBodyRegion,
  type AutoMovieHumanDigit,
  type AutoMovieHumanoidBone,
  type AutoMovieHumanoidRegion,
  type AutoMovieJointTwistPlacement,
  type IAutoMovieActionCall,
  type IAutoMovieActionTarget,
  type IAutoMovieActorContext,
  type IAutoMovieActorWorldFrame,
  type IAutoMovieAngleRange,
  type IAutoMovieArmChainFault,
  type IAutoMovieArticulatedRig,
  type IAutoMovieArticulatedRigReader,
  type IAutoMovieAxisFrame,
  type IAutoMovieBodyMeasure,
  type IAutoMovieBodyMomentum,
  type IAutoMovieBone,
  type IAutoMovieClampPose,
  type IAutoMovieCombinePhysicalMassProperties,
  type IAutoMovieExpression,
  type IAutoMovieExpressionJoint,
  type IAutoMovieFitDigitDescent,
  type IAutoMovieFitDigitToTarget,
  type IAutoMovieHelperBone,
  type IAutoMovieHelperPose,
  type IAutoMovieHumanVisemeWeights,
  type IAutoMovieHumanoidSurfaceExtents,
  type IAutoMovieHumanoidSurfaceReader,
  type IAutoMovieHumanoidSurfaces,
  type IAutoMovieJointAxes,
  type IAutoMovieJointAxesIssue,
  type IAutoMovieJointConstraint,
  type IAutoMovieJointMotion,
  type IAutoMovieJointPose,
  type IAutoMovieJointRotationDomain,
  type IAutoMovieJointRotationFrame,
  type IAutoMovieLookAt,
  type IAutoMovieMark,
  type IAutoMovieMarkBalance,
  type IAutoMovieMarkRomOvershoot,
  type IAutoMovieMotion,
  type IAutoMovieMotionSample,
  type IAutoMoviePhysicalProfile,
  type IAutoMoviePose,
  type IAutoMoviePoseJointCodec,
  type IAutoMoviePoseRig,
  type IAutoMoviePreparedJointRotationFrame,
  type IAutoMoviePrincipalTensorFrame,
  type IAutoMovieQuaternion,
  type IAutoMovieResolveBalanceOutcome,
  type IAutoMovieResolveCenterOfMass,
  type IAutoMovieResolveHumanoidRingModules,
  type IAutoMovieResolvedBone,
  type IAutoMovieResolvedBones,
  type IAutoMovieResolvedJointAngles,
  type IAutoMovieRestFrame,
  type IAutoMovieSkeleton,
  type IAutoMovieSkeletonPoseResolution,
  type IAutoMovieSkeletonTopology,
  type IAutoMovieSwivelArcs,
  type IAutoMovieTwoBoneIK,
  type IAutoMovieValidateJointRom,
  type IAutoMovieVector3,
  type IAutoMovieViolationAppendSink,
  type IAutoMovieVisemeJoint,
  type IAutoMovieYawPitch,
} from "@automovie/interface";

import { actionRegion as actionRegionOwner } from "../internal/actor-targets/actionRegion";
import { bodyRegionBones as bodyRegionBonesOwner } from "../internal/actor-targets/bodyRegionBones";
import { prepareResolveActorWorldFrame as prepareResolveActorWorldFrameOwner } from "../internal/actor-targets/prepareResolveActorWorldFrame";
import { prepareResolveBoneTarget as prepareResolveBoneTargetOwner } from "../internal/actor-targets/prepareResolveBoneTarget";
import { prepareArticulatedRig as prepareArticulatedRigOwner } from "../internal/articulated-rig/prepareArticulatedRig";
import type { IMomentumMeasure as IMomentumMeasureOwner } from "../internal/body-momentum/IMomentumMeasure";
import type { IPosedBody as IPosedBodyOwner } from "../internal/body-momentum/IPosedBody";
import type { IPrincipalMassFrame as IPrincipalMassFrameOwner } from "../internal/body-momentum/IPrincipalMassFrame";
import { prepareApplyMomentumTensor } from "../internal/body-momentum/prepareApplyMomentumTensor";
import { prepareResolveMomentum } from "../internal/body-momentum/prepareResolveMomentum";
import { prepareResolveMomentumBetween } from "../internal/body-momentum/prepareResolveMomentumBetween";
import { prepareResolveMomentumInertia } from "../internal/body-momentum/prepareResolveMomentumInertia";
import { prepareResolveMomentumParts } from "../internal/body-momentum/prepareResolveMomentumParts";
import { prepareResolveMomentumPose } from "../internal/body-momentum/prepareResolveMomentumPose";
import { prepareResolveMomentumRates } from "../internal/body-momentum/prepareResolveMomentumRates";
import { resolveMomentumPrincipal } from "../internal/body-momentum/resolveMomentumPrincipal";
import { prepareResolveBoneRates } from "../internal/bone-rates/prepareResolveBoneRates";
import { prepareSolveResolvedRate as prepareSolveResolvedRateOwner } from "../internal/bone-rates/prepareSolveResolvedRate";
import { CENTER_OF_MASS_PENDULUM } from "../internal/center-of-mass/CENTER_OF_MASS_PENDULUM";
import type { IBalanceMoment as IBalanceMomentOwner } from "../internal/center-of-mass/IBalanceMoment";
import type { IPreparedMassModel as IPreparedMassModelOwner } from "../internal/center-of-mass/IPreparedMassModel";
import { prepareMarkBalance } from "../internal/center-of-mass/prepareMarkBalance";
import { prepareMassModel } from "../internal/center-of-mass/prepareMassModel";
import { prepareResolveBalanceOutcome } from "../internal/center-of-mass/prepareResolveBalanceOutcome";
import { prepareResolveCenterOfMassExtrapolate } from "../internal/center-of-mass/prepareResolveCenterOfMassExtrapolate";
import { prepareResolveCenterOfMassMargin } from "../internal/center-of-mass/prepareResolveCenterOfMassMargin";
import { prepareResolveCenterOfMassMean } from "../internal/center-of-mass/prepareResolveCenterOfMassMean";
import { prepareResolveCenterOfMassPlace } from "../internal/center-of-mass/prepareResolveCenterOfMassPlace";
import { prepareResolveCenterOfMassPoint } from "../internal/center-of-mass/prepareResolveCenterOfMassPoint";
import { resolveCenterOfMass } from "../internal/center-of-mass/resolveCenterOfMass";
import { resolveCenterOfMassFrequency } from "../internal/center-of-mass/resolveCenterOfMassFrequency";
import { resolveCenterOfMassFromRig } from "../internal/center-of-mass/resolveCenterOfMassFromRig";
import { resolveCenterOfMassPendulum } from "../internal/center-of-mass/resolveCenterOfMassPendulum";
import type { IDigitFit as IDigitFitOwner } from "../internal/digit-reach/IDigitFit";
import { prepareFitDigitDescent as prepareFitDigitDescentOwner } from "../internal/digit-reach/prepareFitDigitDescent";
import { prepareFitDigitToTarget as prepareFitDigitToTargetOwner } from "../internal/digit-reach/prepareFitDigitToTarget";
import { clampExpressionWeight as clampExpressionWeightOwner } from "../internal/expression-channels/clampExpressionWeight";
import { expressionChannelWeights as expressionChannelWeightsOwner } from "../internal/expression-channels/expressionChannelWeights";
import { prepareResolveExpressionJoints as prepareResolveExpressionJointsOwner } from "../internal/expression-joints/prepareResolveExpressionJoints";
import { visemeExpressionWeights as visemeExpressionWeightsOwner } from "../internal/expression-joints/visemeExpressionWeights";
import { aimYawPitch as aimYawPitchOwner } from "../internal/gaze-aim/aimYawPitch";
import { prepareGazeChainJoints as prepareGazeChainJointsOwner } from "../internal/gaze-aim/prepareGazeChainJoints";
import { prepareResolveLookAt as prepareResolveLookAtOwner } from "../internal/gaze-aim/prepareResolveLookAt";
import { clampHelperPose as clampHelperPoseOwner } from "../internal/helper-joints/clampHelperPose";
import { prepareResolveHelperFollow as prepareResolveHelperFollowOwner } from "../internal/helper-joints/prepareResolveHelperFollow";
import { prepareHingedArmArticulation as prepareHingedArmArticulationOwner } from "../internal/hinged-arm-articulation/prepareHingedArmArticulation";
import type { IHumanoidNeutralBounds as IHumanoidNeutralBoundsOwner } from "../internal/humanoid-body-measure/IHumanoidNeutralBounds";
import type { IMeasuredBody as IMeasuredBodyOwner } from "../internal/humanoid-body-measure/IMeasuredBody";
import { measureHumanoidBody } from "../internal/humanoid-body-measure/measureHumanoidBody";
import { measureHumanoidBodyWithSurfaces } from "../internal/humanoid-body-measure/measureHumanoidBodyWithSurfaces";
import { resolveHumanoidRingModules } from "../internal/humanoid-ring-modules/resolveHumanoidRingModules";
import { HUMANOID_SKIN_GIVE as HUMANOID_SKIN_GIVEOwner } from "../internal/humanoid-surfaces/HUMANOID_SKIN_GIVE";
import { humanoidDigitBones as humanoidDigitBonesOwner } from "../internal/humanoid-surfaces/humanoidDigitBones";
import { humanoidDigitSurfaces } from "../internal/humanoid-surfaces/humanoidDigitSurfaces";
import { humanoidSurfaceExtents } from "../internal/humanoid-surfaces/humanoidSurfaceExtents";
import { prepareResolveHumanoidSurfaceNormal } from "../internal/humanoid-surfaces/prepareResolveHumanoidSurfaceNormal";
import { prepareResolveHumanoidSurfaceOffset } from "../internal/humanoid-surfaces/prepareResolveHumanoidSurfaceOffset";
import { prepareResolveHumanoidSurfacePlace } from "../internal/humanoid-surfaces/prepareResolveHumanoidSurfacePlace";
import { prepareResolveHumanoidSurfacePoint } from "../internal/humanoid-surfaces/prepareResolveHumanoidSurfacePoint";
import { prepareResolveHumanoidSurfacePointNormal } from "../internal/humanoid-surfaces/prepareResolveHumanoidSurfacePointNormal";
import { resolveHumanoidSurfaceCentred } from "../internal/humanoid-surfaces/resolveHumanoidSurfaceCentred";
import { resolveHumanoidSurfaceMedian } from "../internal/humanoid-surfaces/resolveHumanoidSurfaceMedian";
import { resolveHumanoidSurfaceMirrored } from "../internal/humanoid-surfaces/resolveHumanoidSurfaceMirrored";
import { resolveHumanoidSurfaceRayed } from "../internal/humanoid-surfaces/resolveHumanoidSurfaceRayed";
import { resolveHumanoidSurfaceTwin } from "../internal/humanoid-surfaces/resolveHumanoidSurfaceTwin";
import { resolveHumanoidSurfaces } from "../internal/humanoid-surfaces/resolveHumanoidSurfaces";
import { prepareAddJointMotions as prepareAddJointMotionsOwner } from "../internal/joint-motions/prepareAddJointMotions";
import type { IClamp } from "../internal/joint-rom/IClamp";
import type { IDistalEndSwivelArcsProps as IDistalEndSwivelArcsPropsOwner } from "../internal/joint-rom/IDistalEndSwivelArcsProps";
import type { IImmobileAxisSwivelsProps as IImmobileAxisSwivelsPropsOwner } from "../internal/joint-rom/IImmobileAxisSwivelsProps";
import type { IRomReport as IRomReportOwner } from "../internal/joint-rom/IRomReport";
import type { IRomScan as IRomScanOwner } from "../internal/joint-rom/IRomScan";
import type { ISwivelJoint as ISwivelJointOwner } from "../internal/joint-rom/ISwivelJoint";
import { borrowClampJoint as borrowClampJointOwner } from "../internal/joint-rom/borrowClampJoint";
import { clampJointToSkeletonOwnsConstraint as clampJointToSkeletonOwnsConstraintOwner } from "../internal/joint-rom/clampJointToSkeletonOwnsConstraint";
import { markRomOvershoot } from "../internal/joint-rom/markRomOvershoot";
import { prepareAbductionRange as prepareAbductionRangeOwner } from "../internal/joint-rom/prepareAbductionRange";
import { prepareBoxExcludedSwivels as prepareBoxExcludedSwivelsOwner } from "../internal/joint-rom/prepareBoxExcludedSwivels";
import { prepareBoxLeastSwivels as prepareBoxLeastSwivelsOwner } from "../internal/joint-rom/prepareBoxLeastSwivels";
import { prepareClampJointRom as prepareClampJointRomOwner } from "../internal/joint-rom/prepareClampJointRom";
import { prepareClampJointToSkeleton as prepareClampJointToSkeletonOwner } from "../internal/joint-rom/prepareClampJointToSkeleton";
import { prepareClampJointToSkeletonOf as prepareClampJointToSkeletonOfOwner } from "../internal/joint-rom/prepareClampJointToSkeletonOf";
import { prepareClampJointToSkeletonResolved as prepareClampJointToSkeletonResolvedOwner } from "../internal/joint-rom/prepareClampJointToSkeletonResolved";
import { prepareClampPose as prepareClampPoseOwner } from "../internal/joint-rom/prepareClampPose";
import { prepareDistalEndSwivelArcs as prepareDistalEndSwivelArcsOwner } from "../internal/joint-rom/prepareDistalEndSwivelArcs";
import { prepareDistalEndSwivelMiss as prepareDistalEndSwivelMissOwner } from "../internal/joint-rom/prepareDistalEndSwivelMiss";
import { prepareDistalEndSwivelNearest as prepareDistalEndSwivelNearestOwner } from "../internal/joint-rom/prepareDistalEndSwivelNearest";
import { prepareHingedSwivelFeasible as prepareHingedSwivelFeasibleOwner } from "../internal/joint-rom/prepareHingedSwivelFeasible";
import { prepareImmobileAxisSwivels as prepareImmobileAxisSwivelsOwner } from "../internal/joint-rom/prepareImmobileAxisSwivels";
import { prepareJointRomOvershoot as prepareJointRomOvershootOwner } from "../internal/joint-rom/prepareJointRomOvershoot";
import { prepareJointRomScan as prepareJointRomScanOwner } from "../internal/joint-rom/prepareJointRomScan";
import { prepareRotatedJointRomScan as prepareRotatedJointRomScanOwner } from "../internal/joint-rom/prepareRotatedJointRomScan";
import { prepareScanJointRom as prepareScanJointRomOwner } from "../internal/joint-rom/prepareScanJointRom";
import { prepareSwingConeBlend as prepareSwingConeBlendOwner } from "../internal/joint-rom/prepareSwingConeBlend";
import { prepareToClinicalAngle as prepareClinicalAngleReader } from "../internal/joint-rom/prepareToClinicalAngle";
import { prepareToRigAngle as prepareRigAngleReader } from "../internal/joint-rom/prepareToRigAngle";
import { prepareValidateJointRom as prepareValidateJointRomOwner } from "../internal/joint-rom/prepareValidateJointRom";
import { readJointRomConstraint } from "../internal/joint-rom/readJointRomConstraint";
import { restRelativeConstraint as convertRestRelativeConstraint } from "../internal/joint-rom/restRelativeConstraint";
import { swingConeAngle as readSwingConeAngle } from "../internal/joint-rom/swingConeAngle";
import { indexSkeletonTopology as indexTopology } from "../internal/kinematics/forward-kinematics/indexSkeletonTopology";
import { normalizeClinicalJointAxes } from "../internal/kinematics/joint-axes/normalizeClinicalJointAxes";
import { skeletonJointAxes as mergeSkeletonJointAxes } from "../internal/kinematics/joint-axes/skeletonJointAxes";
import { validateClinicalJointAxesBasis } from "../internal/kinematics/joint-axes/validateClinicalJointAxesBasis";
import { alternateRigJointAngles as alternateRigJointAnglesOwner } from "../internal/pose-resolution/alternateRigJointAngles";
import { clinicalDeviation as clinicalDeviationOwner } from "../internal/pose-resolution/clinicalDeviation";
import { indexPoseJoints as indexPoseJointsOwner } from "../internal/pose-resolution/indexPoseJoints";
import { prepareDecomposeJointRotation as prepareDecomposeJointRotationOwner } from "../internal/pose-resolution/prepareDecomposeJointRotation";
import { prepareJointToQuaternion as prepareJointToQuaternionOwner } from "../internal/pose-resolution/prepareJointToQuaternion";
import { preparePoseJointCodec as preparePoseJointCodecOwner } from "../internal/pose-resolution/preparePoseJointCodec";
import { prepareResolvePose as prepareResolvePoseOwner } from "../internal/pose-resolution/prepareResolvePose";
import { prepareResolvePoseMap as prepareResolvePoseMapOwner } from "../internal/pose-resolution/prepareResolvePoseMap";
import type { IHingedArmSolve } from "../internal/two-bone-reach/IHingedArmSolve";
import { armChainFault as armChainFaultOwner } from "../internal/two-bone-reach/armChainFault";
import { prepareReachPose as prepareReachPoseOwner } from "../internal/two-bone-reach/prepareReachPose";
import { prepareSolveTwoBoneIK as prepareSolveTwoBoneIKOwner } from "../internal/two-bone-reach/prepareSolveTwoBoneIK";
import type { AutoMovieEngineDistalEndSwivelReadings } from "./AutoMovieEngineDistalEndSwivelReadings";
import type { AutoMovieEngineDistalTwistSwivelRange } from "./AutoMovieEngineDistalTwistSwivelRange";
import type { AutoMovieEngineKinematicsJointRotation } from "./AutoMovieEngineKinematicsJointRotation";
import type { AutoMovieEngineKinematicsTypes } from "./AutoMovieEngineKinematicsTypes";

/** Pure forward-kinematics and authored-gaze operations for AutoMovie poses. */
export namespace AutoMovieEngineKinematics {
  /**
   * Prepare forward kinematics: resolve a pose against its skeleton into one
   * transform per bone.
   *
   * Each bone's local rotation is its rest rotation composed with the pose's
   * articulation (jointToQuaternion); its world rotation is the parent's
   * world rotation times that, and its world position is the parent's position
   * plus the rest translation turned by the parent's world rotation. Rest scale
   * is not applied. The walk starts at the pose's `root` transform, or the origin
   * with identity rotation when it is `null`, and visits parents before children,
   * so the result lists bones in that order. The renderer uses `localRotation`;
   * validators and solvers use the world fields.
   *
   * Only bones reachable from a null-parent root are resolved. A bone with an
   * undeclared parent, in a detached subtree or in a parent cycle is omitted, and
   * a skeleton without a root resolves to an empty array; callers that need a
   * bone gate on the topology's reachableBones, which lists the same set. A joint
   * for an undeclared or unreachable bone contributes no transform, but every
   * authored record is still admitted in order; a repeated bone takes the later
   * joint. An optional requested set returns only its reachable bones and
   * computes their ancestors, pruning unrelated subtrees after admission.
   * @param skeleton Rig the pose articulates.
   * @param jointAxes Per-bone clinical axes, such as `AutoMovieEngineHumanoidJointAxes`, for
   * the bones that declare none of their own (skeletonJointAxes); a bone
   * in neither uses the default basis.
   * @param restFrames Per-bone rest frames that read the joint angles as
   * clinical, such as `AutoMovieEngineHumanoidRestFrame`; an absent bone reads its angles as
   * rest-relative.
   * @param topology Index of the same, unchanged skeleton from
   * AutoMovieEngineKinematics.indexSkeletonTopology, reused across poses; omitted, one is built
   * for this call.
   * @param requested Optional output bone set; omitted, resolve every reachable
   * bone. Ancestors are computed internally and need not be requested.
   * @returns The reader of a pose's joint angles and root transform.
   */
  export function prepareResolvePose(
    skeleton: IAutoMovieSkeleton,
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
    restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
    topology?: IAutoMovieSkeletonTopology,
    requested?: readonly AutoMovieHumanoidBone[],
  ): (pose: IAutoMoviePose) => IAutoMovieResolvedBone[] {
    return prepareResolvePoseOwner(
      skeleton,
      jointAxes,
      restFrames,
      topology,
      requested,
    );
  }

  /**
   * Prepare a pose reader that returns fresh bones at their canonical indices.
   *
   * Uses {@link prepareResolvePose}'s parent-first traversal and joint admission.
   * An optional demand leaves unrequested and unreachable slots undefined.
   * A bone's world fields include the pose root in the rig's coordinate frame.
   *
   * @param skeleton The fixed rig the pose articulates.
   * @param jointAxes Host clinical axes for bones without their own declaration.
   * @param restFrames Per-bone clinical rest frames, when given.
   * @param topology A reusable index of the same unchanged skeleton.
   * @param requested Output bones, or every reachable bone when omitted.
   * @returns A reader of a pose's joint angles and root transform.
   */
  export function prepareResolvePoseMap(
    skeleton: IAutoMovieSkeleton,
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
    restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
    topology?: IAutoMovieSkeletonTopology,
    requested?: readonly AutoMovieHumanoidBone[],
  ): (pose: IAutoMoviePose) => IAutoMovieResolvedBones {
    return prepareResolvePoseMapOwner(
      skeleton,
      jointAxes,
      restFrames,
      topology,
      requested,
    );
  }

  /**
   * Prepare one solved aim's distribution over the gaze chain, `neck` then
   * `head`, so a gaze the rig's declared ranges can hold compiles inside them.
   *
   * The head takes as much of each axis as its range holds, since its rotation
   * points the eyes, and the neck takes what remains up to its own range. An
   * aim the head holds alone therefore compiles to the single `head` joint, and
   * the neck appears only when it carries something. Whatever neither range can
   * hold stays on the head unclamped, so the shot's ROM gate reports the head
   * overshooting by exactly the amount the whole chain falls short, as an
   * impossible reach does; bending the aim into range would point the actor
   * somewhere it was never told to look.
   *
   * Splitting relies on the two joints' angles adding along the chain. Both use
   * the default clinical basis, so this holds exactly for a split on one axis
   * when the head rests unrotated relative to the neck, as the canonical
   * humanoid does. Flexion and twist split together compose two non-commuting
   * rotations, so the combined aim then differs slightly from the single-bone
   * aim.
   *
   * The aim stays on the single `head` joint when there is no rig (`null`; the
   * perform-shot ROM gate does not run for a rig-less actor), when the rig
   * declares no `head` or `neck`, or when the head's parent is not the neck,
   * because rotating a neck the head does not hang from would not move the
   * head. A missing per-bone constraint falls back to the default humanoid ROM,
   * as the gate does.
   *
   * @param rig The actor's resolved skeleton, unchanged, or `null` when it has
   *   none.
   * @returns The reader of the sagittal aim in degrees, `+` down, matching the
   *   pose axis, and the transverse aim in degrees about the chain's long axis:
   *   the joints of the aim pose, parent first; abduction is always `null`, and
   *   a neck axis that carries nothing is `null`.
   */
  export function prepareGazeChainJoints(
    rig: IAutoMovieSkeleton | null,
  ): (flexionDeg: number, twistDeg: number) => IAutoMovieJointPose[] {
    return prepareGazeChainJointsOwner(rig);
  }

  /**
   * Prepare the turn of a sampled expression's gaze channels into eye-bone
   * rotations, for a model whose IAutoMovieLookAt is `"bone"`.
   *
   * Each eye channel's weight is its gaze preset's expansion
   * (AutoMovieEngineGazePresetChannels) times the preset intensity, replaced by the
   * expression's own blendshape for that channel when it lists one, and clamped
   * to `[0, 1]`, the rules the viewer's morph
   * expansion applies. A weight scales the declared range in its direction
   * linearly. Each eye's flexion, positive down, is `down · verticalDown − up ·
   * verticalUp`; its twist, positive toward the model's own left, is `out ·
   * horizontalOuter − in · horizontalInner` on the left eye and `in ·
   * horizontalInner − out · horizontalOuter` on the right, since the left eye
   * looks out toward the left and the right eye looks in. The bone's declared
   * axes, or the host table's, decide what those clinical angles rotate about
   * when the pose is resolved.
   *
   * The turn adds to the angles the pose authors on `leftEye` and `rightEye`; an
   * eye the pose does not author joins it only when its turn is nonzero. The
   * channels move from the expression to the bones: a gaze preset becomes
   * `"neutral"` and the eye channels leave the blendshape list, so morphs and
   * expression sinks no longer receive them.
   *
   * Returns `sample` itself when `lookAt` is absent or `"expression"`, or when
   * the expression carries no gaze channel; otherwise a new sample that shares
   * the untouched joints and root with `sample`.
   * @param lookAt The model's gaze declaration, or `undefined` for none.
   * @returns The reader of a sampled pose and expression, as from
   * `sampleMotion`.
   */
  export function prepareResolveLookAt(
    lookAt: IAutoMovieLookAt | undefined,
  ): (sample: IAutoMovieMotionSample) => IAutoMovieMotionSample {
    return prepareResolveLookAtOwner(lookAt);
  }

  /**
   * An expression's ARKit and preset channel weights: the preset's own channel
   * at the intensity, each channel it expands to
   * (AutoMovieEngineExpressionPresetChannels) at the intensity times its
   * factor, the larger kept, and each listed blendshape replacing its
   * channel's weight; every weight clamped to `[0, 1]`.
   *
   * Morph targets and the joints a model binds to channels read the same
   * weights, so a channel means the same on both.
   *
   * @param expression The expression, or `null` for none.
   * @returns A new map from channel or preset name to weight.
   */
  export function expressionChannelWeights(
    expression: IAutoMovieExpression | null,
  ): Map<string, number> {
    return expressionChannelWeightsOwner(expression);
  }

  /**
   * An expression or channel weight clamped to `[0, 1]`.
   *
   * @param value The weight.
   * @returns The clamped weight.
   */
  export function clampExpressionWeight(value: number): number {
    return clampExpressionWeightOwner(value);
  }

  /**
   * Prepare the sum of weighted joint motions onto a pose, as RigLogic sums the
   * deltas its controls give a joint.
   *
   * Motion `i` at weight `w[i]` adds `w[i]` times its angles to its joint's
   * pose angles, a null angle read as zero, and a helper's slide `w[i]` times
   * its translation. Each joint a nonzero weight moved is clamped to its
   * constraint, a humanoid bone's ROM or a helper's ranges, and a joint the
   * pose does not author joins it.
   *
   * @param skeleton The skeleton, with the bones' ROM and the helpers.
   * @param motions Each motion at weight 1.
   * @returns The sum onto a pose of one weight per motion; the pose itself when
   *   no weight moves a joint.
   */
  export function prepareAddJointMotions(
    skeleton: IAutoMovieSkeleton,
    motions: readonly IAutoMovieJointMotion[],
  ): (pose: IAutoMoviePose, weights: readonly number[]) => IAutoMoviePose {
    return prepareAddJointMotionsOwner(skeleton, motions);
  }

  /**
   * Prepare the joint motions a model binds to expression channels
   * (`IAutoMovieModel.expressionJoints`), resolved on a sampled pose before
   * {@link prepareResolveLookAt}.
   *
   * Each channel's weight is {@link expressionChannelWeights}'s. Each binding
   * moves its joint by that weight times its motion through
   * {@link prepareAddJointMotions}. The expression is kept, so the channel
   * still drives the morph target of its name.
   *
   * While the model speaks, the visemes take over every joint a viseme
   * binding (`IAutoMovieModel.visemeJoints`) moves by the speaking share `s`,
   * the summed weight of every viseme but `sil`: each viseme binding moves
   * its joint at its viseme's weight and the channel bindings there at
   * `1 - s` of theirs. `{ sil: 1 }` or no visemes resolve the channels alone,
   * and a line's onset blends without a jump.
   *
   * @param skeleton The model's skeleton.
   * @param bindings The model's expression joints.
   * @param visemeBindings The model's viseme joints.
   * @returns The reader of a sample and the speaking visemes; the sample
   *   itself when no binding carries weight.
   */
  export function prepareResolveExpressionJoints(
    skeleton: IAutoMovieSkeleton,
    bindings: readonly IAutoMovieExpressionJoint[],
    visemeBindings: readonly IAutoMovieVisemeJoint[] = [],
  ): (
    sample: IAutoMovieMotionSample,
    visemes?: IAutoMovieHumanVisemeWeights,
  ) => IAutoMovieMotionSample {
    return prepareResolveExpressionJointsOwner(
      skeleton,
      bindings,
      visemeBindings,
    );
  }

  /**
   * The morph target weights a model's visemes set over its expression's
   * channel weights, for a model that carries `viseme_<name>` targets: each
   * viseme but `sil` weighs its target, 0 outside speech, and every channel
   * whose expression joint moves a viseme-bound joint keeps `1 - s` of its
   * weight, `s` the speaking share {@link prepareResolveExpressionJoints}
   * yields the joint by.
   *
   * @param channels The expression's channel weights
   *   ({@link expressionChannelWeights}).
   * @param visemes The viseme weights, or `undefined` outside speech.
   * @param bindings The model's expression joints.
   * @param visemeBindings The model's viseme joints.
   * @returns The weights to set over the expression's channel weights.
   */
  export function visemeExpressionWeights(
    channels: ReadonlyMap<string, number>,
    visemes: IAutoMovieHumanVisemeWeights | undefined,
    bindings: readonly IAutoMovieExpressionJoint[],
    visemeBindings: readonly IAutoMovieVisemeJoint[],
  ): Map<string, number> {
    return visemeExpressionWeightsOwner(
      channels,
      visemes,
      bindings,
      visemeBindings,
    );
  }

  /**
   * Prepare what following helpers (`IAutoMovieHelperBone.follow`) and
   * pose-space drivers (`IAutoMovieSkeleton.drivers`) add to a pose's helper
   * articulation, as an eyelid follows its eye and a corrective joint follows
   * an arm's swing.
   *
   * Each follow term adds the share of its source angle that the angle's sign
   * selects to the helper's angle on its axis. Each driver solves its radial
   * basis kernel (Lewis et al. 2000) for the weights of its examples at its
   * source's articulation and adds each example's helper articulation by its
   * weight. Everything adds, and the sum with the helper's own pose is clamped
   * to its constraint and slide range once. Read it on the pose about to be
   * placed, after gaze and expression joints.
   *
   * @param skeleton The skeleton declaring the helpers and drivers.
   * @param jointAxes Clinical axes for the driver sources that declare none.
   * @param restFrames Clinical rest frames of the driver sources, where given.
   * @returns The reader of a pose; the pose itself when nothing follows or
   *   drives a helper, or nothing moves one.
   * @throws When a driver's kernel matrix is singular.
   */
  export function prepareResolveHelperFollow(
    skeleton: Pick<IAutoMovieSkeleton, "bones" | "helpers" | "drivers">,
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
    restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
  ): (pose: IAutoMoviePose) => IAutoMoviePose {
    return prepareResolveHelperFollowOwner(skeleton, jointAxes, restFrames);
  }

  /**
   * Clamp a helper's pose to its constraint and slide range, axis by axis. A
   * closed angle axis holds zero and a helper without a slide range does not
   * slide.
   *
   * @param helper The declared helper.
   * @param pose The helper's pose.
   * @returns `pose` itself when it lies in range, else a clamped copy.
   */
  export function clampHelperPose(
    helper: Pick<IAutoMovieHelperBone, "constraint" | "slide">,
    pose: IAutoMovieHelperPose,
  ): IAutoMovieHelperPose {
    return clampHelperPoseOwner(helper, pose);
  }

  /**
   * The two maps between a joint's clinical angles and its bone-local rotation
   * on one rig, for work that must treat a pose's joints as rotations.
   *
   * A joint's `[flexion, abduction, twist]` is an Euler chart of a rotation: at
   * the chart's gimbal (a hanging arm on a T-pose rig, where the shoulder's
   * abduction is 90 degrees from rest) two of the angles turn about one axis,
   * so nearly equal rotations have far apart triples, and a difference or blend
   * taken per angle swings the bone through poses neither side holds.
   * Differences and blends are therefore taken on the rotation, and the result
   * is lowered to angles once.
   *
   * `rotation` is {@link prepareJointToQuaternion} with the rig's axes (a bone's own
   * declaration before the host table, {@link skeletonJointAxes}) and rest
   * frame. `angles` is {@link prepareDecomposeJointRotation} with the same two and the
   * bone's effective range of motion ({@link getConstraint}), so of the
   * equivalent triples it returns the one the range admits best, as the limb
   * fits do. Without a rig both use the default basis with rest-relative angles
   * and the principal chart.
   *
   * That holds for a joint free about all three axes. A hinge or a two-axis
   * joint spans a lower-dimensional set of rotations, which a composed rotation
   * leaves, and its angles have no gimbal inside their range; `ball` tells the
   * two apart so a caller keeps such a joint on its own angles.
   *
   * @param rig The rig the angles are read through; the default basis when
   *   omitted.
   * @returns The forward and inverse maps, by a bone's index.
   */
  export function preparePoseJointCodec(
    rig?: IAutoMoviePoseRig,
  ): IAutoMoviePoseJointCodec.ICodec {
    return preparePoseJointCodecOwner(rig);
  }

  /**
   * Fresh clinical tuples by bone index, LAST duplicate wins. Null angles keep
   * their clinical-zero reading. The caller owns the table and tuples; nothing
   * is retained.
   *
   * @param pose The actual pose whose joint channels are read.
   * @returns Fresh indexed clinical-degree tuples.
   */
  export function indexPoseJoints(
    pose: IAutoMoviePose,
  ): ([number, number, number] | undefined)[] {
    return indexPoseJointsOwner(pose);
  }

  /**
   * The yaw and pitch, in degrees, that aim from `from` at `to` for an actor
   * facing `facingDeg` about +Y: the angles a head, an eye or a camera turns
   * through to look at a target.
   *
   * The world direction is rotated by `-facingDeg` into the actor's frame. Yaw
   * is `atan2(localX, localZ)` in `[-180, 180]`, where 0 is straight ahead and
   * +90 is the actor's left, the direction-target convention. Pitch is
   * `atan2(dy, horizontal)` in `[-90, 90]`, positive up. A target on `from` has
   * no direction and answers `{ yawDeg: 0, pitchDeg: 0 }`. The caller maps the
   * pair onto a rig, such as a head's twist and flexion or a camera's pan and
   * tilt. Heading is periodic modulo 360 degrees. Finite coordinates are
   * uniformly rescaled when differences overflow or heading rotation risks
   * overflow or subnormal precision loss; angles depend on direction rather
   * than distance.
   *
   * @param from Eye or lens position in world metres.
   * @param to Target position in world metres.
   * @param facingDeg Actor heading about +Y in degrees; 0 faces +Z and 90 faces
   *   +X.
   */
  export function aimYawPitch(
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
    facingDeg: number,
  ): IAutoMovieYawPitch {
    return aimYawPitchOwner(from, to, facingDeg);
  }

  /**
   * The second Euler chart of a joint rotation, in rest-relative (rig) degrees:
   * the other triple that composes to the same rotation.
   *
   * A distal twist composes `Ry(a)·Rx(f)·Rz(t)`, whose second chart is `(180 −
   * f, a + 180, t + 180)`; a proximal twist composes `Rz(t)·Ry(a)·Rx(f)`, whose
   * second chart is `(f + 180, 180 − a, t + 180)`. A left-handed basis is
   * extracted against `−twist`, so its twist takes `−180` where a right-handed
   * one takes `+180`, the same rotation by a full turn. No angle is wrapped:
   * the caller chooses the full-turn alias it needs.
   *
   * @param rig The rest-relative angles of one chart, degrees.
   * @param placement Where the basis places the twist; absent means proximal.
   * @param handed `1` for a right-handed basis (`flexion × abduction =
   *   +twist`), `-1` for a left-handed one.
   * @returns The other chart's rest-relative angles, degrees.
   */
  export function alternateRigJointAngles(
    rig: IAutoMovieResolvedJointAngles,
    placement: AutoMovieJointTwistPlacement | undefined,
    handed: 1 | -1,
  ): IAutoMovieResolvedJointAngles {
    return alternateRigJointAnglesOwner(rig, placement, handed);
  }

  /**
   * Prepare the swivels a joint's three-angle box provably refuses: for a joint whose
   * bone-local rotation is a fixed rotation turned about a fixed axis by the
   * swivel (the chain root of `hingedArmSwivel.pose`), a test of whether every
   * swivel from `low` to `high` degrees reads past the joint's box in both of
   * the charts `prepareDecomposeJointRotation` chooses between, so that
   * `prepareJointRomOvershoot` scores each of them above zero.
   *
   * A rotation turned about a fixed axis by `ψ` has a matrix whose every entry
   * is `a + b cos ψ + c sin ψ` (Rodrigues' formula between two fixed
   * rotations), so every entry the decomposition reads is such a sinusoid,
   * fitted exactly from the rotation at 0, 90 and 180 degrees. Each clinical
   * bound is then a sinusoid's sign, in either chart the decomposition reads
   * (`swivelJointReadings.bounds`). Where one such sinusoid exceeds `MARGIN`,
   * its exact roots bound an arc of swivels (`φ ± acos((MARGIN - a) / R)`), and
   * a reading is refused on the union of its axes' arcs. An abduction ceiling
   * that rises with flexion (`prepareAbductionRange`) couples two axes, so its
   * abduction is refused only past the highest ceiling the coupling reaches,
   * which bounds it at every flexion (`swivelJointReadings.interval`). A swing
   * cone (`swingDeg`) couples flexion and abduction too, so no arc of one
   * sinusoid bounds it: each one-degree piece of the turn the axes leave is
   * refused in a chart where the cone's closed-form bound over the piece
   * certainly exceeds it by `MARGIN` (`swivelJointReadings.coneExceeded`). The
   * arcs are `boxRefusedArcs`'s.
   *
   * Every refusal is certain. A sinusoid above `MARGIN` puts its angle past the
   * bound by more than `MARGIN` radians, the joints' tolerance
   * (`AutoMovieEngineRomTolerance`, about 1.7e-4), far beyond the rounding of
   * the fit, of the arc's ends and of the decomposition itself (near 1e-15);
   * and an outer angle's vector is then longer than `MARGIN`, past the gimbal
   * band (`sqrt(ε)`, 1.5e-8) inside which the decomposition pins that angle
   * instead. A joint gated by swing and twist, which the box does not score, is
   * read by its range instead (`swingTwistExcludedSwivels`) when the frame the
   * overshoot reads it in is given, and refuses nothing otherwise; an axis
   * without an interval, an outer interval wider than a half turn (whose
   * refusal is an intersection, not a union, of two arcs) and a middle interval
   * met twice by the half turn the middle angle covers refuse nothing, so the
   * test only ever says less than the box would.
   *
   * @param props The joint.
   * @returns The reader of its rotation by swivel: whether every swivel in
   *   `[low, high]`, degrees, is refused; a joint with nothing to refuse refuses
   *   no swivel.
   */
  export function prepareBoxExcludedSwivels(
    props: ISwivelJoint,
  ): (
    rotation: (swivel: number) => IAutoMovieQuaternion,
  ) => (low: number, high: number) => boolean {
    return prepareBoxExcludedSwivelsOwner(props);
  }

  /** A joint whose swivels are read, without its rotation by swivel. */
  export type ISwivelJoint = ISwivelJointOwner;

  /**
   * Prepare the swivels at which each limit of a joint's three-angle box is least
   * violated, for a joint whose bone-local rotation is a fixed rotation turned
   * about a fixed axis by the swivel (the chain root of
   * `hingedArmSwivel.pose`).
   *
   * Each clinical bound, in either chart the decomposition reads, is the sign
   * of a sinusoid of the swivel (`swivelJointReadings.bounds`; Tolani, Goswami
   * and Badler 2000, section 3.2.3: a joint limit maps to a sinusoid of the
   * swivel angle), positive past the bound and growing with the angle's
   * distance past it. Where no swivel is legal, every limit some swivel
   * violates is least violated at its sinusoid's least value, in closed form
   * (`swivelArcs.least`), so these swivels are where a search for the least
   * overshoot starts. They are candidates, not the answer: an outer angle's
   * sinusoid is its vector's length times the sine of its excess, and two
   * limits violated together are least where their sum is, which the caller's
   * own score decides. A bound that no swivel violates, or a constant one,
   * gives no swivel. An abduction ceiling that rises with flexion is read at
   * the highest ceiling the coupling reaches (`swivelJointReadings.interval`),
   * and a swing cone at the swivel where the joint's twist axis turns least
   * from rest, the greatest `cos f · cos a` (`swivelJointReadings.cone`).
   *
   * @param props The joint; `joint` is not read.
   * @returns The reader of its rotation by swivel: the swivels, degrees, the
   *   cone's and at most one a bound in each chart; null for an unconstrained
   *   joint or one gated by swing and twist, whose range the box does not read.
   */
  export function prepareBoxLeastSwivels(
    props: ISwivelJoint,
  ): (rotation: (swivel: number) => IAutoMovieQuaternion) => number[] | null {
    return prepareBoxLeastSwivelsOwner(props);
  }

  /**
   * The squared distance of one joint's clinical angles from the anatomical
   * neutral, `flexion² + abduction² + twist²`, in square degrees.
   *
   * All-zero clinical angles are the standing pose the ROM table is written
   * about, so a smaller value is less articulation. {@link prepareReachPose} sums it
   * over the shoulder and elbow as the least-effort tie-break among arm poses
   * whose ROM overshoot is equal. The value is only meaningful for clinical
   * angles; rest-relative angles have a different origin.
   *
   * @param joint Resolved clinical angles in degrees.
   */
  export function clinicalDeviation(
    joint: IAutoMovieResolvedJointAngles,
  ): number {
    return clinicalDeviationOwner(joint);
  }

  /**
   * One prioritized descent of a digit's fit: a primary residual (where the
   * point goes) met first, and a secondary one (how it is turned, how its
   * joints couple) bettered only in what the primary leaves free, inside the
   * range the projection keeps.
   *
   * Each step is the damped least-squares step of the primary task, h1 =
   * -(J1'J1
   *
   * - Mu I)^-1 J1'r1, plus the secondary task's damped step taken in the
   *   regularized null complement, N = I - (J1'J1 + mu I)^-1 J1'J1. This damped
   *   complement is not an exact null projector; actual primary admission below
   *   keeps the task priority. The direction follows the task-priority inverse
   *   kinematics of Nakamura, Hanafusa and Yoshikawa 1987 ("Task-priority based
   *   redundancy control of robot manipulators", IJRR 6(2):3-15) in the damped
   *   form of Chiaverini 1997 ("Singularity-robust task-priority redundancy
   *   resolution", IEEE TRA 13(3):398-410). A variable standing on a bound its
   *   descent pushes against (the projection undoes a resolution's move along
   *   the negative gradient) is held for the step, the active set of a
   *   projected Newton method (Bertsekas 1982); the gradient is the primary's
   *   while the primary is unmet, so the secondary never holds a joint the
   *   primary needs.
   *
   * A trial is accepted lexicographically: while the primary is unmet, only
   * when it lowers the primary; once met (within the effector's motion for one
   * resolution step of every joint, `tolerance`), when it keeps the primary met
   * and lowers the secondary. The damping follows Levenberg-Marquardt with
   * Nielsen's update at its bounds (Madsen, Nielsen and Tingleff 2004,
   * Algorithm 3.16, tau = 1e-3): a third on an accepted step, a doubling growth
   * on a rejected one, so the steps shrink until the descent stops, when the
   * step it would take moves no variable by more than `step`. Once the primary
   * is met, a rejected secondary step is first backtracked by halves under the
   * same projected acceptance, down to that original resolution. This admits a
   * feasible shorter step despite the damped complement's primary leakage.
   * Finite differences keep two task probes per variable; a separable clipped
   * coordinate uses its actual feasible span instead of dividing by 2*step,
   * which would halve a derivative at a range end. Interior and coupled
   * projections retain their existing central denominator. Residual, projection
   * and tolerance callbacks are pure functions of their supplied values
   * throughout this synchronous descent, as the finite-difference and damping
   * law require. Rejected damping trials keep the accepted point, Jacobians and
   * active set unchanged; only acceptance rebuilds linearization. A satisfied
   * primary with zero squared secondary cannot admit any strictly improving
   * trial and returns immediately. With no variables, the projected point and
   * empty-column primary Jacobian are the only possible result.
   *
   * @param n The count of the variables.
   * @param props The residuals, the projection, the resolution and the primary's
   *   tolerance.
   * @returns The reader of the start: the variables where the descent stops,
   *   projected.
   */
  export function prepareFitDigitDescent(
    n: number,
    props: Omit<IAutoMovieFitDigitDescent.IProps, "start">,
  ): (start: readonly number[]) => number[] {
    return prepareFitDigitDescentOwner(n, props);
  }

  /**
   * Prepare a digit fit using its clinical joints within range of motion.
   *
   * The point goal takes priority over optional normal alignment and the
   * middle-to-distal flexion ratio. With a normal and `plane`, plane
   * distance and normal alignment take priority over position in the plane.
   * The normal error measures the chord between the two unit directions.
   * Normal and ratio errors use the effector offset length as their lever.
   *
   * The descent starts from the posed digit. It tries the middle of the ranges
   * when the first solve misses its primary tolerance or satisfies a point
   * goal with the normal facing away. If the same problem persists, a
   * projected coordinate step can give the descent a better starting pose.
   * Each trial is projected before measurement. Independent clinical intervals
   * use analytic world columns from the accepted trial's forward kinematics.
   * Coupled projections and unverified conventions use feasible differences.
   *
   * Supply a rig prepared from the same skeleton and clinical convention to
   * reuse its forward kinematics. An optional positive `rate`, in degrees
   * per metre, eases the positional goal near full extension. The returned
   * residual measures distance from the original point or plane in metres.
   *
   * @param input The fixed rig, joint list and effector.
   * @returns The reader of a current pose and a world goal.
   * @throws {Error} If the joint list is empty, the rate is nonpositive,
   *   or a required bone cannot be resolved.
   */
  export function prepareFitDigitToTarget(
    input: IDigitFit,
  ): (
    posed: IAutoMoviePose,
    target: IAutoMovieVector3,
    normal?: IAutoMovieVector3,
    plane?: boolean,
  ) => IAutoMovieFitDigitToTarget.IResult {
    return prepareFitDigitToTargetOwner(input);
  }

  /** What a digit's fit is fixed to: all but the pose and its goal. */
  export type IDigitFit = IDigitFitOwner;

  /**
   * Prepare the feasible swivels of a chain's root joint: the intervals of the swivel
   * its limits leave, for a root whose bone-local rotation is a fixed rotation
   * turned about a fixed axis by the swivel (Tolani, Goswami and Badler 2000,
   * section 3.2.3: each joint limit maps to intervals of the swivel angle, and
   * the feasible swivels are their intersection).
   *
   * They are the complement of the arcs the root's range provably refuses: a
   * box's in either chart `prepareDecomposeJointRotation` chooses between, so a
   * swivel either chart admits is feasible (`boxRefusedArcs`), and a
   * swing-twist gate's (`swingTwistRefusedArcs`). Every refusal is certain, so
   * every legal swivel lies in a feasible interval; a feasible interval may
   * still hold swivels the full score refuses, where a limit's analysis says
   * less than the range (a swing region's radius below its greatest, a box axis
   * without an interval). The intervals are closed form but for a swing cone,
   * read per one-degree piece (`boxRefusedArcs`).
   *
   * @param props The root joint.
   * @returns The reader of its rotation by swivel: the disjoint feasible arcs,
   *   degrees, each starting in [0, 360); every swivel when nothing is refused;
   *   none when every swivel is.
   */
  export function prepareHingedSwivelFeasible(
    props: ISwivelJoint,
  ): (
    rotation: (swivel: number) => IAutoMovieQuaternion,
  ) => IAutoMovieSwivelArcs.IArc[] | "all" {
    return prepareHingedSwivelFeasibleOwner(props);
  }

  /**
   * Prepare generic rigid FK over typed joints, without a species or
   * humanoid-bone branch.
   *
   * Each link's local frame is its rest composed with its joint's motion
   * (Featherstone 2008, ch. 4): a revolute or continuous joint turns degrees
   * about its axis, a prismatic one slides metres along it, a spherical one
   * turns by its clinical angles, and a fixed one stays. Couplings (URDF mimic,
   * OpenSim coordinate couplers) are resolved before any spatial transform,
   * leaders first; a reversible follower named in a read derives its leader, the
   * last of two followers in the order the caller gave them.
   *
   * @param rig A connected rigid tree of typed joints.
   * @returns An independent prepared reader; later mutation of rig data cannot
   *   rewrite it.
   * @throws {RangeError} For a malformed graph, transform, basis, limit or
   *   coupling (a cycle, a leader that is not a one-axis joint, a table whose
   *   leaders do not increase, a reversible map that cannot be inverted), or
   *   when a read names an absent link, gives a value to a link of another
   *   joint type or violates a limit or a locked axis.
   */
  export function prepareArticulatedRig<Bone extends string>(
    rig: IAutoMovieArticulatedRig<Bone>,
  ): IAutoMovieArticulatedRigReader<Bone> {
    return prepareArticulatedRigOwner<Bone>(rig);
  }

  /**
   * Validate a joint-axis basis and return it with unit-length axes, ready for
   * quaternion composition and decomposition.
   *
   * The axes must pass {@link validateJointAxesBasis}: non-zero and mutually
   * orthogonal, with a supported rotation order and compatible twist placement.
   * Otherwise the first issue is thrown as `<path> <expected>`, such as
   * `jointToQuaternion axes.twist must have non-zero length`. The result has
   * unit axes and any declared placement and rotation order; a rig prepares it
   * once and passes the basis to its per-pose readers.
   *
   * @param axes Basis to check; read, never modified.
   * @param path Diagnostic path prefix naming the caller's input.
   * @returns A fresh unit basis.
   */
  export function normalizeJointAxes(
    axes: IAutoMovieJointAxes,
    path: string,
  ): IAutoMovieJointAxes {
    return normalizeClinicalJointAxes(axes, path);
  }

  /**
   * Prepare the arm pose, upper arm and forearm articulation, that brings the
   * `side` hand onto a target in the skeleton's model space: the harness `reach` verb
   * made concrete with analytic hinge geometry and the original bounded swivel
   * search for its clinical range of motion.
   *
   * Segment offsets and the shoulder's rest frame come from the skeleton's rest
   * pose, and {@link prepareHingedArmArticulation} solves the chain: the elbow turns
   * only about its own flexion axis, so its abduction and twist are zero as an
   * elbow's immobile axes require, and the shoulder spends the chain's exact
   * swivel freedom on staying inside the rig's declared range of motion. An
   * unreachable target extends the arm fully toward it, so the hand stops on
   * the reachable shell instead of failing. A target no legal pose reaches
   * still returns the least-overshoot pose, which the shot's ROM gate then
   * reports.
   *
   * The angles are clinical, so `validatePose` can compare them with the ROM
   * table directly. The clinical axes and the rest frame are two halves of one
   * convention: this function applies {@link AutoMovieEngineHumanoidJointAxes}
   * under any axes the arm bones declare ({@link skeletonJointAxes}) and so
   * defaults `restFrames` to the matching
   * {@link AutoMovieEngineHumanoidRestFrame}. Pass a table for a rig with its
   * own rest convention, or `{}` for raw rest-relative angles.
   *
   * Returns `null` when `side` is not `"left"` or `"right"` (the value arrives
   * from runtime calls), when the upper arm, lower arm or hand is missing, when
   * they are not one parent chain (lower arm under upper arm, hand under lower
   * arm), when the chain is not reachable from a root, when the chain is
   * geometrically degenerate, or when {@link armChainFault} finds an elbow that
   * cannot bend the arm.
   *
   * @param skeleton Rig whose arm is solved; read, never modified.
   * @param side Which arm reaches.
   * @param restFrames Per-bone rest frames for the clinical lift; defaults to
   *   `AutoMovieEngineHumanoidRestFrame`.
   * @returns The reader of the point the hand lands on, in the skeleton's model
   *   space.
   */
  export function prepareReachPose(
    skeleton: IAutoMovieSkeleton,
    side: "left" | "right",
    restFrames?: Partial<
      Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>
    >,
  ): (target: IAutoMovieVector3) => IAutoMoviePose | null {
    return prepareReachPoseOwner(skeleton, side, restFrames);
  }

  /**
   * Prepare what an impulse does to a standing body's balance: it absorbs it
   * within its base, catches it with capture steps, or falls.
   *
   * The impulse `J` changes the centre of mass's velocity to `v + J / m` and
   * its angular momentum about the centre by `(p - c) × J`. The body is a
   * linear inverted pendulum of length `l` with eigenfrequency `ω0 = sqrt(g /
   * l)`, whose extrapolated centre `ξ = x + v / ω0` must lie within the base of
   * support for the body to stay (Hof, Gazendam and Sinke 2005, J Biomech
   * 38:1-8): inside the support polygon, the body absorbs the push.
   *
   * Outside it, the body steps, the capture point `ξ` diverging from the centre
   * of pressure as the pendulum does, `d(t) = d0 exp(ω0 t)` (the capture point
   * of Pratt, Carff, Drakunov and Goswami 2006, as the stepping literature
   * states it): until the first foot lands, `first` after the impulse, the
   * centre of pressure is held at the base's edge along the lead, so `d0` is
   * the capture point's distance beyond that edge. A foot lands at most `reach`
   * (a leg length, as `stagger` reaches) beyond the last centre of pressure and
   * catches the capture point within its half length, `margin`; one that falls
   * short moves the centre of pressure to its front edge, `reach + margin` on,
   * and leaves the rest to diverge over the next swing, `step`: `d_{k+1} =
   * (d_k
   *
   * - Reach - margin) exp(ω0 step)`. The recurrence shrinks to a catch exactly
   *   when the first landing's distance is below its fixed point `d* = (reach +
   *   margin) a / (a - 1)`, `a = exp(ω0 step)`, the infinite-step capture
   *   distance in the framework of Koolen, de Boer, Rebula, Goswami and Pratt
   *   2012 ("Capturability-based analysis and control of legged locomotion,
   *   Part 1", Int J Robot Res 31(9)); at or past it no number of steps catches
   *   the body and it falls. Both papers are located, not yet read at the
   *   source; the recurrence is derived here from the linear inverted
   *   pendulum's divergence. The steps are laid along the lead from the base's
   *   edge.
   *
   * The bounds are the impulse magnitudes along the push's horizontal direction
   * at which the outcome changes: `m ω0 b` to leave the base, with `b` the
   * distance from the current extrapolated centre to the base's edge along the
   * push, and `m ω0 (e + d* exp(-ω0 first) - lead)` to leave the capture
   * region, with `e` the centre's distance to the base's edge along the push
   * and `lead` the current extrapolated centre's distance from the centre.
   *
   * @param props The body's mass, length, reach, half foot length, step time and
   *   gravity.
   * @returns The reader of the body's state, the impulse, the support and the
   *   first foot's landing: the outcome, the steps and the bounds.
   * @throws {Error} When the mass, the length, the reach or a step time is not
   *   positive, there is no support point, or the gravity is not positive, in
   *   that order, at the read.
   */
  export function prepareResolveAutoMovieBalanceOutcome(
    props: Omit<IAutoMovieResolveBalanceOutcome.IProps, keyof IBalanceMoment>,
  ): (moment: IBalanceMoment) => IAutoMovieResolveBalanceOutcome.IOutcome {
    return prepareResolveBalanceOutcome(props);
  }

  /**
   * The body's state, the impulse, the support and the first foot's landing at
   * one moment.
   */
  export type IBalanceMoment = IBalanceMomentOwner;

  /**
   * Prepare instantaneous centroidal momentum from actual bone-origin rates.
   *
   * The model, posed parts, bones and rates must describe the same instant and
   * the same unchanged mass model, in one common frame. Bone linear rates are
   * metres per second and angular rates radians per second in that frame. Parts
   * and their centre come from the existing mass-model pose owner; principal
   * axes retain that owner's actual principal-to-common rotation. A part's
   * centre moves at `v_bone + omega_bone cross (c_part - p_bone)`. The result
   * has the existing momentum shape, with centre and rates at this instant
   * rather than at the middle of a finite interval.
   *
   * Every part remains present, including zero-mass parts whose intrinsic
   * inertia can still contribute spin under the existing mass-model contract.
   * The whole body needs finite positive mass. Inputs are borrowed for this
   * synchronous reduction, and every returned vector is fresh. This function
   * does not replace the two-pose momentum API or certify callback
   * derivatives.
   *
   * @param model The same ordered SI mass model that produced posed.
   * @returns The reader of its rigid parts and mass-weighted centre at this
   *   instant, the actual common-frame bone poses used to produce them and the
   *   actual common-frame origin and angular derivatives of the bones:
   *   instantaneous centre, centre velocity and linear/angular momentum.
   * @throws {Error} When total mass is not positive, part count/masses do not
   *   match, or a segment's bone/rate is missing.
   */
  export function prepareResolveAutoMovieMomentumRates(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (
    posed: IPosedBody,
    bones: IAutoMovieResolvedBones,
    rates: readonly (
      | AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsBoneRate
      | undefined
    )[],
  ) => IAutoMovieBodyMomentum {
    return prepareResolveMomentumRates(model);
  }

  /**
   * Build the rigid rest-pose ring modules shared by the polygon body mesh and
   * its collision solids.
   *
   * A forward and lower jaw tip shapes the head's lower ring, pitched along the
   * line from behind the neck to the jaw tip, while the cranial rings stay
   * level and the supplied crown is kept. A ring's points lie in its own
   * section plane, so two rings of one module need not be parallel. When a foot
   * supplies a heel and a same-side hallux tip, their horizontal direction
   * aligns the rigid foot and toe rings. Otherwise, each region follows the
   * joint-based shape. The forefoot rings centre on the toe roots' span across
   * the foot and reach its borders, each root's girth radius beyond its centre,
   * so the drawn breadth across the metatarsal heads is that span. The supplied
   * joints remain the pivots of the finished modules.
   *
   * @param bones Required torso, arm, finger, leg and toe rest joints in
   *   parent-before-child order. Coordinates and half-dimensions use metres in
   *   the Human frame, +X forward, +Y up and +Z to the left.
   * @returns Modules in drawing order, followed by the remaining segments in
   *   joint order.
   * @throws {Error} When a required joint or endpoint is missing, a palm has no
   *   length to its fingers, or a supplied foot outline has zero horizontal
   *   direction.
   */
  export function resolveAutoMovieHumanoidRingModules(
    bones: readonly IAutoMovieResolveHumanoidRingModules.IBone[],
  ): IAutoMovieResolveHumanoidRingModules.IModule[] {
    return resolveHumanoidRingModules(bones);
  }

  /**
   * The depth a pressed human skin gives, metres: 10 mm. Two of one body's own
   * rigid modules or collision solids that meet within it rest against each
   * other, as soft tissue presses; deeper, one passes through the other. It is
   * the motion tangle audit's limit in `@automovie/motions` and
   * the placed-scene collision check's give between a jointed body's own parts,
   * so a contact and an error are one boundary in both: the film's tolerance
   * of the body against itself (`AutoMovieEngineFilmTolerance.SELF`).
   */
  export const HUMANOID_SKIN_GIVE: number = HUMANOID_SKIN_GIVEOwner;

  /**
   * The three bones of a handed digit, from the hand outward.
   *
   * A finger reads its proximal, intermediate and distal phalanges. The thumb
   * has no intermediate phalanx, so it reads its metacarpal, proximal and
   * distal bones instead.
   *
   * @param digit The digit on the performer's own side, such as `leftThumb`.
   * @returns A fresh tuple of the digit's base, middle and distal bones.
   */
  export function humanoidDigitBones(
    digit: AutoMovieHumanDigit,
  ): [AutoMovieHumanoidBone, AutoMovieHumanoidBone, AutoMovieHumanoidBone] {
    return humanoidDigitBonesOwner(digit);
  }

  /**
   * The tip and the pad of every digit of both hands, as bone-local frames on
   * each digit's distal phalanx.
   *
   * A digit's tip is where a ray from its last joint, along its distal phalanx
   * (the line from the joint before it), leaves the phalanx's colliders, with
   * the exited collider's outward normal: the index fingertip as
   * `resolveAutoMovieHumanoidSurfaces` has always placed it, now for every
   * digit. Its pad is the palmar face of the same phalanx: where a ray from the
   * middle of the phalanx, between the last joint and the tip, leaves the
   * colliders toward the palm's side. The palm faces -Y in the canonical rest
   * (`AutoMovieEngineHumanoidRestFrame`), so the palmar direction is -Y made
   * perpendicular to the phalanx; the rig's thumb lies in the palm's plane with
   * its nail up, so its pad faces the same side. A profile with no segment for
   * a phalanx reads the hand's colliders instead, as the index tip did.
   *
   * Both sides are resolved; the caller replaces each left frame with its right
   * twin's mirror image, as it does for every region.
   *
   * @param rays The rest-pose readers of the body
   *   (`AutoMovieEngineHumanoidSurfaceRays.prepareTools`).
   * @param profile The body's physical profile, segments keyed by rig bones.
   * @returns The tip and pad frames of every digit, keyed by region.
   * @throws {Error} When a digit bone is missing or a ray misses its colliders.
   */
  export function autoMovieHumanoidDigitSurfaces(
    rays: Pick<IAutoMovieHumanoidSurfaceReader, "at" | "local" | "surface">,
    profile: IAutoMoviePhysicalProfile,
  ): Partial<
    Record<AutoMovieHumanoidRegion, IAutoMovieHumanoidSurfaces.IFrame>
  > {
    return humanoidDigitSurfaces(rays, profile);
  }

  /**
   * The extent of every region of a body: the radius of the disc about the
   * region's point that is still that region, read from the body's own rest
   * pose. A named region of the skin reaches until the next one begins, so its
   * disc reaches half way to the nearest other region that faces the same way
   * (two discs overlap on the surface only where they face it from one side, so
   * a palm and the back of the same hand, a chest and an upper back, are never
   * each other's bound), and no farther than half its segment's least breadth,
   * so the disc stays on the face of the segment it lies on (a forearm's disc
   * does not wrap round to the arm's other side). No region is smaller than the
   * 10 mm a pressed skin gives, the contact tolerance a hand on it is read
   * against.
   */
  export function autoMovieHumanoidSurfaceExtents(
    regions: Readonly<
      Record<AutoMovieHumanoidRegion, IAutoMovieHumanoidSurfaces.IFrame>
    >,
    at: (bone: AutoMovieHumanoidBone) => IAutoMovieResolvedBone,
    bounds: IAutoMovieHumanoidSurfaceExtents.ReadBounds,
  ): Record<AutoMovieHumanoidRegion, number> {
    return humanoidSurfaceExtents(regions, at, bounds);
  }

  /**
   * The per-bone clinical axes a skeleton articulates with: each bone's own
   * declared {@link IAutoMovieBone.axes}, then the host's `jointAxes` table.
   *
   * A bone that declares axes describes its own rest frame, so its declaration
   * wins over a table the host chose for a whole family of rigs, such as
   * `AutoMovieEngineHumanoidJointAxes`; every other bone keeps the table's
   * entry, and a bone in neither falls through to
   * `AutoMovieEngineDefaultJointAxes` where the caller reads it. Every engine
   * entry that receives both a skeleton and a table, forward or inverse, reads
   * its table through this or applies the same precedence per bone, so pose
   * resolution, baking and the solvers agree on one rig.
   *
   * Returns `jointAxes` itself when no bone declares axes, and a shared frozen
   * empty table when it is also omitted, so the common case allocates nothing;
   * otherwise a new table that the caller owns. The declared axes are not
   * validated here: `validateModel` admits them, and `normalizeJointAxes`
   * throws on a malformed basis where it is used.
   *
   * @param skeleton Rig whose bones may declare axes.
   * @param jointAxes Host table for the bones that declare none.
   */
  export function skeletonJointAxes(
    skeleton: IAutoMovieSkeleton,
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>> {
    return mergeSkeletonJointAxes(skeleton, jointAxes);
  }

  /**
   * Prepare the closed-form angles of a two-segment chain whose tip reaches a
   * goal at straight-line `distance` from its root, by the law of cosines.
   *
   * `bend` is the interior angle at the mid joint, 180 straight and smaller as
   * the chain folds; `lift` is the angle between the upper segment and the
   * root-to-goal line. The caller orients the chain toward the goal and turns
   * the mid joint and the root by these angles. A distance below `|upper −
   * lower|` or above `upper + lower` is clamped to that bound and `clamped` is
   * set, so the chain fully folds or extends instead of producing `NaN`. When
   * both segments are equal and the goal is at the root, `lift` is 0.
   *
   * Lengths and distance share one unit. Throws when a length is not positive,
   * the distance is negative, or relative side products cannot be represented
   * after common rescaling. Extreme common units are rescaled before squaring;
   * ordinary lengths retain their arithmetic order.
   *
   * @param upper Root-to-mid segment length, positive.
   * @param lower Mid-to-tip segment length, positive.
   * @returns The reader of the root-to-goal distance, non-negative.
   */
  export function prepareSolveTwoBoneIK(
    upper: number,
    lower: number,
  ): (distance: number) => IAutoMovieTwoBoneIK {
    return prepareSolveTwoBoneIKOwner(upper, lower);
  }

  /**
   * Every reason a joint-axis basis cannot serve the clinical angle
   * conversions, as located issues; an empty list means the basis is usable.
   *
   * Each axis must have finite components and a length above `1e-9`; it need
   * not be unit length, because {@link normalizeJointAxes} normalizes after this
   * check. When all three axes have a direction, each pair must be orthogonal
   * within an absolute cosine of `1e-6`, so the clinical angles form a real
   * basis instead of silently skewing forward or inverse kinematics. A declared
   * `twistPlacement` must be `"proximal"` or `"distal"`. The only explicit
   * `rotationOrder` is `"flexion-abduction-twist"`, which permits omitted or
   * distal twist placement. Issues are listed in that order, each with a path
   * under `path` such as `<path>.twist.y`.
   *
   * @param axes Basis to check; read, never modified.
   * @param path Diagnostic path prefix naming the caller's input.
   */
  export function validateJointAxesBasis(
    axes: IAutoMovieJointAxes,
    path: string,
  ): IAutoMovieJointAxesIssue[] {
    return validateClinicalJointAxesBasis(axes, path);
  }

  /**
   * Prepare a body's balance at one instant as inspection marks: the centre of
   * mass, or the extrapolated centre the caller balances on, as a point, and
   * the base of support as the polygon around the support points on the floor
   * plane.
   *
   * The base of support is the convex hull of the support points in the
   * horizontal XZ plane, as `resolveAutoMovieCenterOfMassImplementation.margin`
   * measures balance on it, drawn as a closed polyline through the hull's
   * points at their own heights; one support point is drawn as a point and two
   * as a segment. The centre is flagged when its margin of stability on that
   * base is negative, that is when it lies outside the base.
   *
   * | Kind      | Label             | Colour          | Path             |
   * | --------- | ----------------- | --------------- | ---------------- |
   * | `com`     | `centre of mass`  | Olive `6b8e23`  | `<path>/com`     |
   * | `support` | `base of support` | Sienna `a0522d` | `<path>/support` |
   *
   * Both are in world metres and unanchored. It throws when there is no support
   * point.
   *
   * @param path The body's path, which the marks extend.
   * @returns The reader of the centre the caller balances on, world metres (the
   *   centre of mass of `prepareResolveAutoMovieCenterOfMassPlace`, or its
   *   extrapolation by `prepareResolveAutoMovieCenterOfMassExtrapolate`, Hof
   *   2005), and the support contact points, world metres: the centre's mark,
   *   then the base's.
   */
  export function prepareMarkAutoMovieBalance(
    path: IAutoMovieMarkBalance.IProps["path"],
  ): (
    centre: IAutoMovieMarkBalance.IProps["centre"],
    support: IAutoMovieMarkBalance.IProps["support"],
  ) => IAutoMovieMark[] {
    return prepareMarkBalance(path);
  }

  /**
   * Turn joints' range-of-motion overshoot at one instant into flagged
   * inspection marks at the joints that exceed their range.
   *
   * Each entry is a joint's path, its world position in metres and its
   * overshoot in degrees, as `prepareJointRomOvershoot` measures it. A joint with a
   * positive overshoot, or an unmeasurable one (`Infinity`), becomes one
   * flagged point of kind `rom`, label `range overshoot`, colour olive drab
   * `556b2f`, at path `<path>/rom`; a joint within its range draws nothing. The
   * mark is in world metres and unanchored.
   *
   * It throws for a negative overshoot.
   *
   * @param entries Joints with their world positions and measured overshoots.
   * @returns One flagged mark per joint past its range, in the entries' order.
   */
  export function markAutoMovieRomOvershoot(
    entries: IAutoMovieMarkRomOvershoot.IEntries,
  ): IAutoMovieMark[] {
    return markRomOvershoot(entries);
  }

  /**
   * Prepare the swivels at which the end joint of a chain whose mid segment
   * twists distally (a wrist beyond a forearm) cannot take a requested rotation
   * inside its range, as arcs in closed form.
   *
   * The end joint's two free angles are read off where the mid segment points
   * in the requested rotation's frame (`AutoMovieEngineDistalEndSwivelReadings`
   * states the derivation): the abduction by its sine `-d_flexion`, the flexion
   * by the vector `(d_abduction, d_twist)`, every component a sinusoid of the
   * swivel. Each bound of the joint's box therefore refuses the arc where its
   * sinusoid exceeds the margin (`swivelArcs`), as `prepareBoxExcludedSwivels` reads a
   * root joint's box.
   *
   * The arcs say nothing of the mid segment's own twist range: the twist the
   * request leaves it is not a sinusoid of the swivel, though where it meets an
   * end of its range is (`AutoMovieEngineDistalTwistSwivelRange`), and the
   * swivel chosen is the caller's to verify.
   *
   * @param props The end joint and the margin.
   * @returns The reader of the mid segment's direction by swivel: the refused
   *   arcs merged over a turn, every swivel, or null when the analysis does not
   *   apply (`AutoMovieEngineDistalEndSwivelReadings.prepare`).
   */
  export function prepareDistalEndSwivelArcs(
    props: IDistalEndSwivelArcsProps,
  ): (
    direction: (swivel: number) => IAutoMovieVector3,
  ) => IAutoMovieSwivelArcs.IArc[] | "all" | null {
    return prepareDistalEndSwivelArcsOwner(props);
  }

  /** The end joint and the margin. */
  export type IDistalEndSwivelArcsProps = IDistalEndSwivelArcsPropsOwner;

  /**
   * Prepare a certified lower bound, over an interval of swivels, of how far the end
   * joint of a chain whose mid segment twists distally (a wrist beyond a
   * forearm) must miss a requested rotation, degrees.
   *
   * Whatever twist the mid segment takes and wherever in its box the end joint
   * stands, the rotation the chain shows carries the mid segment's world axis
   * `u` to `d(f, a) = (-sin a, cos a sin f, cos a cos f)` in the end joint's
   * basis, with `(f, a)` inside the box
   * (`AutoMovieEngineDistalEndSwivelReadings`), while the requested rotation
   * carries it to `x(s)`, the direction the readings give at swivel `s`. A
   * rotation by an angle moves no unit vector by more than that angle, so the
   * angle between the shown and the requested rotation is at least the angle
   * from `x(s)` to the nearest `d(f, a)` of the box: the spherical distance
   * from a point to a rectangle of latitudes (abduction) and longitudes
   * (flexion) about the flexion axis. Inside the rectangle's longitudes that
   * distance is the abduction's excess past its interval; outside them the
   * nearest point lies on one of the two bounding meridians, where the
   * direction's cosine with the meridian point of abduction `a` is `-x_f sin a
   *
   * - C cos a`, `c = x_a sin e + x_t cos e`, greatest at the abduction nearest
   *   `atan2(-x_f, c)`.
   *
   * `x(s)` circles an axis as the swivel turns, on a circle whose radius is the
   * norm of its sinusoids' cosine (or sine) coefficients, so it moves by at
   * most that radius per unit of swivel and the distance, which changes by no
   * more than its point moves, is bounded over an interval by its value at the
   * middle less the radius times the half width.
   *
   * The bound is lowered by the joints' tolerance
   * (`AutoMovieEngineRomTolerance`), within which a projection onto the box may
   * stand past its ends, so it stays below every miss it bounds.
   *
   * @param props The end joint.
   * @returns The reader of the mid segment's direction by swivel: the bound over
   *   `low` to `high` degrees, never negative; null when the analysis does not
   *   apply (`AutoMovieEngineDistalEndSwivelReadings.prepare`).
   */
  export function prepareDistalEndSwivelMiss(
    props: AutoMovieEngineDistalEndSwivelReadings.IProps,
  ): (
    direction: (swivel: number) => IAutoMovieVector3,
  ) => ((low: number, high: number) => number) | null {
    return prepareDistalEndSwivelMissOwner(props);
  }

  /**
   * Prepare the swivel nearest a desired one at which a chain whose mid segment twists
   * distally (an arm) can take a requested end rotation: outside the arcs its
   * end joint's box refuses (`prepareDistalEndSwivelArcs`) and where the twist the
   * rotation leaves the mid segment lies inside its range
   * (`AutoMovieEngineDistalTwistSwivelRange`).
   *
   * The admissible swivels are a union of intervals whose ends are the refused
   * arcs' ends and the twist range's breakpoints, so the admissible swivel
   * nearest the desired one is the desired one itself or one of those ends:
   * each is tested, a breakpoint a step of `APART` either side of itself since
   * the admission changes there, and the nearest admitted is returned (the
   * admissible swivel nearest the desired one, Tolani, Goswami and Badler 2000,
   * section 3.2.4). When none is admitted (no swivel lets the joints take the
   * rotation exactly, or the twist analysis is not given) the result is the
   * swivel outside the refused arcs nearest the desired one, the candidate the
   * box alone gives. The caller verifies the returned swivel by its own score.
   *
   * @param arcs The swivels the end joint's box refuses, merged
   *   (`swivelArcs.union`), or every swivel.
   * @param range The twist range's breakpoints and admission; null when that
   *   analysis does not apply.
   * @returns The reader of the desired swivel, degrees: the swivel, degrees in
   *   any turn; null when the box refuses every swivel.
   */
  export function prepareDistalEndSwivelNearest(
    arcs: readonly IAutoMovieSwivelArcs.IArc[] | "all",
    range: AutoMovieEngineDistalTwistSwivelRange.IRange | null,
  ): (desired: number) => number | null {
    return prepareDistalEndSwivelNearestOwner(arcs, range);
  }

  /**
   * Prepare the swivels at which a joint with one immobile axis can take the rotation
   * asked of it, in closed form.
   *
   * A joint whose range leaves one clinical axis immobile (an ankle's axial
   * twist) has two degrees of freedom, so of a requested three-degree rotation
   * the chain's swivel must supply the third: the joint takes the rotation
   * exactly only where the rotation demanded of it reads that axis at its
   * neutral. For a demanded rotation that is a fixed rotation turned about a
   * fixed axis by the swivel, the reading is a sinusoid's root
   * (`swivelJointReadings`): the middle angle `asin(s)` is neutral where `s -
   * sin n` vanishes, and an outer angle `atan2(y, x)` is neutral, in the
   * principal chart or the alternate one a half turn on, where `y cos n - x sin
   * n` vanishes. There are at most two such swivels (`swivelArcs.roots`),
   * Tolani, Goswami and Badler's analytic treatment of a joint limit as a
   * function of the swivel (2000, Graphical Models 62).
   *
   * The roots are candidates, not certificates: the joint's two free axes may
   * still lie outside their intervals there, and a reading inside the
   * decomposition's gimbal band is pinned instead, so the caller scores each
   * and keeps a candidate only when its own measure finds the rotation met.
   *
   * @param props The joint.
   * @returns The reader of the rotation demanded of it by swivel: the candidate
   *   swivels, degrees in [0, 360), none when the axis never reads neutral; null
   *   when the joint has no range, a swing-twist gate, or not exactly one
   *   immobile axis, so this analysis does not apply.
   */
  export function prepareImmobileAxisSwivels(
    props: IImmobileAxisSwivelsProps,
  ): (rotation: (swivel: number) => IAutoMovieQuaternion) => number[] | null {
    return prepareImmobileAxisSwivelsOwner(props);
  }

  /**
   * Why the analytic arm IK cannot articulate one arm chain of `skeleton`, or
   * `null` when it can.
   *
   * `AutoMovieEngineHumanoidJointAxes` puts the arm's flexion on local +Y
   * because the canonical humanoid rests in the VRM T-pose with its arms along
   * local ±X. On a rig whose forearm rests along that flexion axis, such as
   * arms hanging along −Y, elbow flexion only rolls the forearm about its own
   * length: the hand never moves, the chain has one reachable radius instead of
   * a shell, and no reach can be solved. This function reports that rig, naming
   * the lower arm and both directions in `reason`.
   *
   * The test reads the rig, not a pose name, because a retargeted quadruped's
   * front legs ride the arm chains and may legitimately rest along −Y. Callers
   * therefore ask it only where an arm verb is performed: the perform-shot gate
   * refuses the verb with this reason, and {@link prepareReachPose} gives `null`.
   *
   * `null` also answers every case that is not this fault: a missing hand, a
   * hand not parented to the lower arm (its rest offset is then not in the
   * elbow's frame), a zero-length forearm, and an axis table with no or a
   * zero-length elbow flexion axis. {@link prepareReachPose} reports the structural
   * cases itself as a chain it cannot measure.
   *
   * @param skeleton Rig whose arm chain is read; only rest offsets are used.
   * @param side Which arm to test.
   * @param jointAxes Per-bone clinical axes; defaults to
   *   `AutoMovieEngineHumanoidJointAxes`, the table every arm computation
   *   applies, under any axes the lower arm declares itself.
   */
  export function armChainFault(
    skeleton: IAutoMovieSkeleton,
    side: "left" | "right",
    jointAxes?: Partial<
      Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>
    >,
  ): IAutoMovieArmChainFault | null {
    return armChainFaultOwner(skeleton, side, jointAxes);
  }

  /**
   * Prepare the recovery of a joint's flexion, abduction and twist, in degrees, from its
   * bone-local rotation: the inverse of {@link prepareJointToQuaternion} for the same
   * `axes` and `frame`. IK solvers compute quaternions and lower them through
   * this into the angles a pose carries.
   *
   * Changing basis by `M = [flexion | abduction | twist]` turns a proximal
   * twist's `qTwist · qAbduction · qFlexion` into `Rz·Ry·Rx` and a distal
   * twist's `qAbduction · qFlexion · qTwist` into `Ry·Rx·Rz`. The explicit
   * clinical order `qFlexion · qAbduction · qTwist` uses `Rx·Ry·Rz`. The
   * inverse reads each matrix from dot products of the axes with the rotated
   * axes. At the gimbal (middle angle ±90°), only one combination of the outer
   * angles is determined. The inverse pins flexion for a legacy proximal twist,
   * abduction for a legacy distal twist, and twist for the explicit clinical
   * order to zero, preserving the observable combination. The pin holds within
   * a projected cosine of the square root of the unit roundoff, about 1.5e-8,
   * where the two outer angles are otherwise rounding noise and the pinned
   * angles rebuild the rotation within 1e-7 radian. A left-handed basis, such
   * as the default (`flexion × abduction = −twist`), is extracted against
   * `−twist` and the twist sign restored, so the round trip holds for any
   * orthonormal basis.
   *
   * `frame` lifts the rest-relative angles to clinical ones, `clinical = sign ·
   * r
   *
   * - Neutral`. A `domain`with a non-null constraint also considers the
   *   rotation's second Euler chart,`(f + 180, 180 − a, t + 180)`for proximal
   *   twist and flexion-abduction-twist, and`(180 − f, a + 180, t + 180)` for a
   *   distal one, and the full-turn alias of each angle nearest the
   *   constraint's range. The candidate with the least {@link prepareJointRomOvershoot}
   *   wins, the principal chart on a tie. Every candidate is the same rotation,
   *   so a pose no chart can hold keeps its overshoot instead of being
   *   clamped.
   *
   * Throws on an invalid axis basis (see {@link normalizeJointAxes}). A non-unit
   * quaternion is read as its rotation matrix, which is only a rotation for a
   * unit quaternion.
   *
   * @param axes Clinical axis basis; defaults to
   *   `AutoMovieEngineDefaultJointAxes`.
   * @param frame Rest frame lifting rest-relative angles to clinical ones;
   *   omitted, the angles stay rest-relative.
   * @param domain Bone and resolved ROM that choose among equivalent charts;
   *   omitted or with a `null` constraint, the principal chart is returned.
   * @returns The reader of a bone-local articulation rotation; unit length
   *   expected.
   */
  export function prepareDecomposeJointRotation(
    axes?: IAutoMovieJointAxes,
    frame?: IAutoMovieRestFrame,
    domain?: IAutoMovieJointRotationDomain,
  ): (q: IAutoMovieQuaternion) => IAutoMovieResolvedJointAngles {
    return prepareDecomposeJointRotationOwner(axes, frame, domain);
  }

  /**
   * Prepare the conversion of a joint's clinical flexion, abduction and twist, in degrees, into
   * one bone-local rotation quaternion.
   *
   * Flexion turns about `axes.flexion` (default local X, sagittal), abduction
   * about `axes.abduction` (default Z, frontal) and twist about `axes.twist`
   * (default Y, the bone's long axis). The composition follows
   * `axes.twistPlacement`. A proximal twist, the default, turns the swing axes
   * with it, as the head turns below its nodding joint:
   *
   *     q = qTwist · qAbduction · qFlexion
   *
   * A distal twist turns the moved segment about its own long axis before the
   * swing, as the forearm pronates beyond the elbow, so a pose without twist is
   * the same rotation in either placement:
   *
   *     q = qAbduction · qFlexion · qTwist
   *
   * A declared flexion-abduction-twist order takes precedence over twist
   * placement and uses the rig's clinical vectors in the ISB hip sequence
   * (https://www.isbweb.org/standards/hip.pdf, Hip Order of Rotation):
   *
   *     q = qFlexion · qAbduction · qTwist
   *
   * `axes` lets a rig whose bone frames are not aligned to the clinical planes
   * keep flexion sagittal, such as a T-pose arm that needs flexion about Y. A
   * `null` angle contributes no rotation. With a `frame`, each angle is read as
   * clinical and mapped to the rig's rest-relative angle, `r = (clinical −
   * neutral) / sign`, so one clinical convention serves both sides of a
   * mirrored rig. {@link prepareDecomposeJointRotation} is the inverse for the same
   * `axes` and `frame`.
   *
   * Throws on an invalid axis basis (see {@link normalizeJointAxes}).
   *
   * @param axes Clinical axis basis; defaults to
   *   `AutoMovieEngineDefaultJointAxes`.
   * @param frame Rest frame mapping clinical angles to rest-relative ones;
   *   omitted, the angles are already rest-relative.
   * @returns The reader of clinical angles in degrees; `null` axes are at rest.
   */
  export function prepareJointToQuaternion(
    axes?: IAutoMovieJointAxes,
    frame?: IAutoMovieRestFrame,
  ): AutoMovieEngineKinematicsJointRotation.IComposer {
    return prepareJointToQuaternionOwner(axes, frame);
  }

  /**
   * Index a skeleton's parent-child topology once, for forward-kinematics work
   * repeated over many poses of the same skeleton.
   *
   * `roots` lists the bones without a parent and `children` each bone's
   * children, both in declaration order. `reachableBones` holds every bone
   * whose parent chain ends at such a root: a bone whose parent is undeclared,
   * or whose chain is a cycle, is never entered from a root and is absent. The index is a snapshot; it holds the
   * skeleton's bone objects, so a caller that later changes `skeleton.bones`
   * must build a new one. Duplicate bone names throw before traversal because
   * one identity cannot own two parent links or two rest transforms.
   *
   * @param skeleton Rig to index; read, never modified.
   */
  export function indexSkeletonTopology(
    skeleton: IAutoMovieSkeleton,
  ): IAutoMovieSkeletonTopology {
    return indexTopology(skeleton);
  }

  /**
   * Prepare two-bone arm IK whose mid joint bends only about its own flexion hinge, with
   * the chain root's free swivel spent on the rig's range of motion.
   *
   * The elbow rotates by `θ` about `hinge` alone, so its abduction and twist
   * decompose to zero, which is what an elbow's immobile axes require, and the
   * bend plane is the hinge's own plane. Splitting the far segment into the part
   * along the hinge and the part it swings gives the root-to-effector span
   *
   *     |m(θ)|² = k + α·cos θ + β·sin θ
   *
   * So the span equals the target distance where `R·cos(θ − φ) = distance² − k`,
   * with `R = hypot(α, β)` and `φ = atan2(β, α)`: an arccos whose two roots are
   * the chain's two bend branches. A target outside the reachable span takes the
   * fully extended or fully folded root, so the effector stops on the reachable
   * shell along the line to the target. A root outside the mid joint's own
   * `range` stops at the nearer limit in the same way, the effector resting on
   * the legal shell along that line and the result reporting the `shortfall`; of
   * two branches the one stopping nearer the target is swept, because a candidate
   * past the hinge's limit would be clamped by the caller afterwards and land
   * somewhere no candidate was scored at.
   *
   * The root joint first aims `m(θ)` at the target, then any extra rotation about
   * `m(θ)` leaves the effector where it is. The function sweeps that swivel in
   * `SWIVEL_STEP` increments on each branch, ordering candidates by the least
   * `overshoot` (legal, zero, ahead of any other exactly; two positive ones tied
   * within the decomposition's rounding, 1e-9 degree), then the least
   * `deviation`, both from `score`. Every local minimum of a sweep is then
   * refined between its neighbouring steps by Brent's method under the same
   * ordering (`refineHingedSwivel`), to the width golden-section search leaves
   * after `REFINEMENTS` passes, and the best of the sweeps and the refinements
   * is returned; a request mirrored left to right refines to the mirrored
   * swivel within that width. So the chosen pose follows a moving target continuously
   * rather than in swivel steps, a legal interval narrower than one step is still
   * found from the dip it leaves in the sweep, and between two basins the truly
   * better one wins rather than the one a sample happened to fall nearer the
   * bottom of. The caller owns the decomposition and the rig's ROM, so the
   * geometry here holds no rig policy.
   *
   * A caller that can certify swivels its score refuses (`excluded`) spares their
   * scoring, and the pose is still the full sweep's. A step is skipped when every
   * swivel within two steps of it is refused, and a step whose bracket, a step
   * either way, is refused is not refined; every other step is scored and
   * compared with its true neighbours, since a step that is not skipped and could
   * be refined has both neighbours scored. When the pruned sweep finds a legal
   * candidate, the full sweep's answer is that candidate: a refused swivel, a
   * step or a refinement inside a refused bracket, is never legal, so it can
   * never be ahead of a legal candidate (legality is compared exactly); every
   * legal candidate of the full sweep is a scored step or the refinement of a
   * step that is scored with the same neighbours, so it is the same candidate in
   * both; and the ordering among legal candidates, met in the same order, is the
   * same. When the pruned sweep finds none, the full sweep decides, so a chain
   * that cannot reach legally still returns its least overshoot.
   *
   * A cold fit with `closed` candidates and no `tie` or `minimum` scores them
   * alone and returns the best when it is legal and `met` accepts it: where a
   * requested term is met only at isolated swivels, those are the whole
   * admissible set and no search can add to it.
   *
   * A cold fit with a `pole` and no `tie` or `minimum` searches locally from it
   * (`hingedSwivelPole`) and returns a legal result without the sweep, so it
   * follows the bend hint rather than jumping to a far, marginally better
   * swivel.
   *
   * A cold fit whose caller certifies that no candidate can pass `met` (`unmet`)
   * skips the pole start, whose result `met` would refuse.
   *
   * Each limit of the root joint is a sinusoid of the swivel, so its feasible
   * swivels are intervals in closed form, and the caller's refusal (`excluded`)
   * is their complement (Tolani, Goswami and Badler 2000, section 3.2.3). A cold
   * fit whose refusal covers every swivel of every swept branch has no legal
   * candidate, and its answer is the least overshoot: on each branch the best of
   * the swivels at which a limit is least violated (`least`, in closed form)
   * starts the local search of the full score (`hingedSwivelPole`), and the
   * better branch result answers, with no sweep. Without `least` the sweep
   * decides as before.
   *
   * A caller continuing a fit of a nearby target (`near`) skips the sweep: a
   * `closed` candidate less than a step from the seed answers when legal and met
   * (`hingedSwivelNear`), and otherwise the seed's branch, its swivel refined
   * within one step either way by the same Brent search under the same
   * ordering, to the seed's `tolerance` (`IAutoMovieSwivelNear`). Every result
   * names its branch and swivel, the seed a nearby fit continues from. If
   * dividing a positive subnormal tolerance by the initial bracket width
   * underflows, the difference of logarithms keeps the mathematically finite
   * refinement count finite; ordinary ratios retain their original expression. A
   * placed pole (`IProps.placed`, a place the law's own elbow search chose)
   * answers at the pole where it is legal. Otherwise a continued fit walks from
   * its seed toward the pole and stops at the edge of the legal interval the seed
   * lies in, and a cold fit takes the legal swivel nearest the pole on any
   * branch, walking out from it both ways; each edge is found by swivel steps and
   * bisection on the candidate's legality. Only where no swivel is legal does the
   * sweep decide. A continued fit never leaves its seed's branch: where the
   * branch holds no legal closed-form candidate, the seed is refined as any
   * other, and its caller's course decides whether that continuation stands. With
   * certified global score minima and no second key, the first scored coarse
   * candidate ends a cold search only if its actual two keys equal both minima
   * exactly. No later candidate can be strictly ahead, so the original candidate
   * and complete-tie seed are preserved; later coarse candidates cannot use this
   * shortcut because earlier refinements precede them.
   *
   * Returns `null` for a degenerate chain: a mid or end offset shorter than
   * `1e-6`, a target within `1e-6` of the chain root, a hinge shorter than
   * `1e-6`, or `R` below `1e-9`, a hinge parallel to the far segment that cannot
   * change the span (armChainFault reports that rig).
   */
  export function prepareHingedArmArticulation(
    fixed: AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsHingedArmArticulationFixed,
  ): IHingedArmSolve {
    return prepareHingedArmArticulationOwner(fixed);
  }

  /**
   * Prepare the propagation of declared instantaneous local rotation rates
   * through native FK.
   *
   * Every input bone must come from the same current prepareResolvePose snapshot and
   * unchanged unit-rotation rig as topology, including the ancestors of every
   * demanded bone. Root placement must likewise have a unit rotation. Local
   * angular rates are radians per second in the moving bone's frame:
   * localRotation^-1 times its derivative has vector part omega/2. Root rates
   * are in the resolved bones' common frame, with linear velocity at position.
   * A missing local rate is unknown, including on an unlisted pose joint; a
   * producer that proves rest articulation constant supplies an explicit zero.
   *
   * Native FK applies no root/rest scale and holds each rest translation and
   * rest rotation fixed. This entry differentiates precisely that convention.
   * Changing rest transforms, changing axes/rest frames, or an independently
   * scaled/transformed bone snapshot needs a different derivative producer.
   * Missing ancestors/rates return undefined so the owner can retain its
   * generic sampled path. Inputs are read without modification; the successful
   * table and every velocity record are fresh and caller-owned.
   */
  export function prepareResolveAutoMovieBoneRates(
    topology: IAutoMovieSkeletonTopology,
  ): (
    bones: IAutoMovieResolvedBones,
    localBodyAngularRates: readonly (IAutoMovieVector3 | undefined)[],
    root: AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsRootRate,
  ) =>
    | (
        | AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsBoneRate
        | undefined
      )[]
    | undefined {
    return prepareResolveBoneRates(topology);
  }

  /**
   * Prepare the current square differential kinematics `J(q) qdot = goalRate`.
   * Match each task row to the goal derivative's frame and unit. The output
   * rate of each coordinate is in that coordinate's unit per second. Its
   * positive physical scale divides the coefficients and goal together. Keep
   * the supplied matrix and vectors immutable until return.
   *
   * Supply an analytic Jacobian on a single smooth branch. Include uncontrolled
   * ancestor and root motion in the Jacobian or subtract it from the desired
   * rate in the same task frame. Active constraints, changing constraint sets,
   * rectangular systems and unsupported charts require a derivative fallback.
   *
   * A solved result includes the residual in task units, scaled backward
   * errors, an infinity condition estimate and the computed inverse defect.
   * Their magnitudes describe the represented system and its numerical solve.
   *
   * @param rowScale Positive physical scale for every task row.
   * @returns The reader of the nonempty square task-row and coordinate-column
   *   matrix and the task derivative in the corresponding row units per second:
   *   fresh rates and diagnostics, or an unsupported, singular pivot or
   *   unrepresentable arithmetic result.
   */
  export function prepareSolveResolvedRate(
    rowScale: readonly number[],
  ): (
    jacobian: readonly (readonly number[])[],
    goalRate: readonly number[],
  ) => AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsSolveResolvedRateResult {
    return prepareSolveResolvedRateOwner(rowScale);
  }

  /**
   * Prepare the total range-of-motion overshoot of one joint's clinical angles,
   * in degrees, or `0` when the joint is within its constraint.
   *
   * It sums the overshoot of every fault {@link prepareScanJointRom}'s reader
   * reports, the measure the pose gate's `prepareValidateJointRom` words into its
   * violations, so a solver that ranks candidates by this number cannot judge
   * itself by a kinder rule than the gate, and a ranking over hundreds of
   * candidates builds no message for any of them. A `null` constraint scores
   * `0`.
   *
   * Prepare the gate's exact overshoot sum for joints of one fixed bone. The
   * bone, constraint and optional frame stay unchanged for the scorer's
   * synchronous operation. A null constraint still scores zero without
   * admitting any coordinate. The scanner owns lazy prepared basis/factor
   * sharing for gated joints; every candidate retains its original checks,
   * numerical reading and fault order.
   *
   * Constant setup owns one closure and the scanner's fixed-size optional
   * frame/composer until caller release. No target or joint result survives a
   * score, and a changed rig or ROM requires a new scorer.
   *
   * Every supplied joint must name the prepared bone. The scanner keeps its
   * canonical humanoid frame fallback when no rig is supplied and owns all
   * interval, cone and swing-twist rules. Preparation adds no tolerance,
   * alternative frame or candidate-answer cache; each actual score is scanned.
   * The optional rotation is the one the angles were read from on the range's
   * own frame (`AutoMovieEngineKinematics.prepareJointRomScan`).
   */
  export function prepareJointRomOvershoot(
    bone: AutoMovieHumanoidBone,
    constraint: IAutoMovieJointConstraint | null,
    rig?: IAutoMoviePreparedJointRotationFrame,
  ): (joint: IAutoMovieJointPose, rotation?: IAutoMovieQuaternion) => number {
    return prepareJointRomOvershootOwner(bone, constraint, rig);
  }

  /**
   * Prepare a joint's admitted abduction interval at a flexion: its `abduction`
   * interval, the ceiling raised linearly with flexion by its `abductionFlexed`
   * coupling up to that coupling's flexion and held beyond
   * (`IAutoMovieFlexedAbduction`); extension keeps the neutral ceiling.
   *
   * @param constraint The joint's range.
   * @returns The reader of its flexion, degrees, or null at rest: the interval,
   *   the constraint's own when it has no coupling or the flexion adds nothing;
   *   null for an immobile axis.
   */
  export function prepareAbductionRange(
    constraint: IAutoMovieJointConstraint,
  ): (flexion: number | null) => IAutoMovieAngleRange | null {
    return prepareAbductionRangeOwner(constraint);
  }

  /**
   * Prepare to project one joint into admitted axis intervals, preserving null rest and
   * forcing specified immobile axes to zero. A swing cap blends toward the box
   * point nearest neutral; unrestricted multi-turn overrides are outside the
   * bisection's monotonic-segment guarantee.
   *
   * A ball joint whose constraint declares `swingTwist`, on a bone with axes in
   * its frame (the caller's `rig`, or the humanoid tables' through
   * `AutoMovieEngineSwingTwistRange.of`), is instead brought into its range as
   * a rotation (`AutoMovieEngineSwingTwistRange.prepareProject`: its direction along
   * its great circle from rest, its twist clamped) and read back in the reading
   * the three-angle box prefers; a joint already inside comes back as given.
   *
   * @param bone The bone every joint read belongs to.
   * @param constraint Its resolved range.
   * @param rig The bone's frame as the caller's rig resolves it; the humanoid
   *   tables' when absent.
   * @returns The reader of the joint's clinical angles: the joint in range, a
   *   value, the input record itself where every projected angle is its own,
   *   else a fresh record; neither is to be edited.
   */
  export function prepareClampJointRom(
    bone: AutoMovieHumanoidBone,
    constraint: IAutoMovieJointConstraint,
    rig?: IAutoMoviePreparedJointRotationFrame,
  ): (joint: IAutoMovieJointPose) => IAutoMovieJointPose {
    return prepareClampJointRomOwner(bone, constraint, rig);
  }

  /**
   * Prepare actual joint clamps for one unchanged rig operation. Each bone's
   * constraint and frame are read once, and every incoming joint is projected. A
   * bone whose frame refuses refuses its own joints alone.
   *
   * An optional axes table must be the complete result of
   * skeletonJointAxes(skeleton, AutoMovieEngineHumanoidJointAxes) for this same
   * operation.
   *
   * Metadata setup costs O(B+D), followed by the existing projection per input
   * joint, for B bones and D requested names. The returned function owns at
   * most B first-bone records, D clamp closures with optional lazy swing-twist
   * bases and one axes table; release it when the operation ends, including
   * failure. A later solve creates a new preparation, so no mutable skeleton
   * identity is cached.
   *
   * @param skeleton The rig, unchanged until the returned clamp is released.
   * @param resolvedAxes Its already resolved canonical axes table, when
   *   available.
   * @returns A clamp that preserves each unconstrained input joint by identity,
   *   carrying its angle-taking form (IPrepared.values).
   */
  export function prepareClampJointToSkeleton(
    skeleton: IAutoMovieSkeleton,
    resolvedAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): IAutoMovieClampPose.IJoints {
    return prepareClampJointToSkeletonOwner(skeleton, resolvedAxes);
  }

  /**
   * One bone's clamp under a skeleton, its override or the humanoid table and
   * its swing-twist frame resolved once, for a caller that clamps the same bone
   * many times within one solve (a sweep's candidates): each call clamps
   * with the skeleton as it stood when the clamp was made, its override,
   * otherwise the humanoid default table, and an unconstrained joint returns by
   * identity. Nothing is kept beyond the
   * closure, since a skeleton's contents may change between solves.
   *
   * @param bone The bone.
   * @param skeleton The skeleton.
   * @returns The clamp of a joint of that bone.
   *
   *   States the one-bone closure, fixed-input operation scope, skeleton mutation
   *   boundary and caller-owned lifetime. Uses the first matching bone for
   *   override precedence and the shared private constraint gate, resolving a
   *   current skeleton frame only for an actual swing-twist clamp. One
   *   first-bone lookup and one shared clamp preparation; numerical projection
   *   stays in prepareClampJointRom. Missing bones preserve default ROM, and an
   *   unconstrained bone never resolves a swing-twist frame. O(B) lookup and,
   *   only for a swing-twist constraint, an O(B) axis merge are paid once per
   *   closure; box/cone clamps skip unused axes metadata and later invocations
   *   perform the existing projection only. The closure borrows this
   *   operation's resolved constraint and frame; a new preparation reads
   *   current skeleton contents, including axes replaced on the same bones
   *   list. The caller owns one closure borrowing one constraint and frame
   *   until its solve ends; no global skeleton cache, task or handle is
   *   retained.
   */
  export function prepareClampJointToSkeletonOf(
    bone: IAutoMovieJointPose["bone"],
    skeleton: IAutoMovieSkeleton,
  ): (joint: IAutoMovieJointPose) => IAutoMovieJointPose {
    return prepareClampJointToSkeletonOfOwner(bone, skeleton);
  }

  /**
   * Prepare the same one-bone clamp from a caller's first matching bone and
   * frame reader, allowing one pose operation to share its index and axes. The
   * supplied record must belong to bone; undefined preserves named default ROM.
   * The frame reader runs only after the joint is constrained.
   *
   * @param bone The joint's bone name.
   * @param found The first matching skeleton bone, or undefined when absent.
   * @param readRig The frame resolved from that same unchanged skeleton.
   * @returns A clamp for joints of bone, borrowing the resolved constraint and
   *   frame.
   *
   *   States lookup provenance, absent-bone default behavior, frame-reader
   *   ordering and the closure's fixed bone and lifetime. getConstraint owns
   *   override/default precedence; an unconstrained joint returns by identity,
   *   otherwise the frame is read once and prepareClampJointRom performs each actual
   *   projection. This shared preparation separates bone lookup from the
   *   unchanged constraint gate and projection used by standalone and full-pose
   *   clamps. Does not validate skeleton membership, repair axes or cache a
   *   clamped answer; the caller supplies the actual first matching bone and
   *   same-skeleton rig reader. Constant preparation apart from the caller's
   *   frame reader, then the existing projection for every joint; no bone scan
   *   is performed here. Reuses this operation's constraint/frame and a
   *   swing-twist frame's lazy basis while preserving every actual projection;
   *   no state is shared across solves. One returned clamp owns its optional
   *   prepared frame, private readers and at most one admitted-axis reference
   *   and one swing basis plus borrowed constraint/axis/frame records, released
   *   with the operation; ordinary box clamps keep no prepared swing basis and
   *   a one-shot swing clamp pays the fixed-size wrapper and its three
   *   closures.
   */
  export function prepareClampJointToSkeletonResolved(
    bone: IAutoMovieJointPose["bone"],
    found: IAutoMovieBone | undefined,
    readRig: () => IAutoMovieJointRotationFrame | undefined,
  ): (joint: IAutoMovieJointPose) => IAutoMovieJointPose {
    return prepareClampJointToSkeletonResolvedOwner(bone, found, readRig);
  }

  /**
   * Borrow this owner's exact factory callable for synchronous scratch inputs.
   * The returned function is the original callable, with no replacement or
   * extra invocation. Its closure stores only fixed source metadata and never
   * an input or result joint. Unconstrained projection can return the input
   * itself; copy a selected/retained result before editing that scratch again.
   *
   * The declaration from of/resolved/prepare names its exact producer.
   * Unknown, wrapped, proxied or bound callbacks return undefined, so their
   * original fresh-input/callback behavior remains the consumer's fallback.
   * This lookup certifies no ROM, matching domain, projection outcome or input
   * validity. It costs constant work, stores no joint and retains no callable
   * strongly; release the borrowed function with its owning operation.
   */
  export function borrowClampJoint(
    clamp: IClamp,
  ): ((joint: IAutoMovieJointPose) => IAutoMovieJointPose) | undefined {
    return borrowClampJointOwner(clamp);
  }

  /**
   * Test whether a genuine one-joint clamp owns the exact borrowed constraint.
   * All-bone clamps and opaque callbacks have no one-joint constraint
   * identity.
   *
   * The declaration binds the constraint to the one-joint clamp that uses it.
   * Identity proves the fixed domain without constructing a joint, invoking the
   * clamp or retaining an input or projection result.
   */
  export function clampJointToSkeletonOwnsConstraint(
    clamp: IClamp,
    constraint: IAutoMovieJointConstraint,
  ): boolean {
    return clampJointToSkeletonOwnsConstraintOwner(clamp, constraint);
  }

  /**
   * Prepare full-pose clamps: each returns a new pose/joint array by applying
   * effective skeleton ROM to each joint. Root and unconstrained joint records
   * remain borrowed; pose/skeleton identity admission and unrestricted
   * multi-turn cone correctness are separate responsibilities. The
   * skeleton and its records must stay unchanged until this function is
   * released; every pose's numerical projection still runs, including when a
   * caller intentionally clamps an earlier clamp's result again.
   *
   * The shared joint owner lazily indexes B bones and prepares D requested
   * names once. Each call still costs O(J) projections and creates a fresh
   * wrapper and joint array, borrowing its root and unconstrained records. The
   * caller releases the closure on completion or failure; no pose or projected
   * result is retained between calls.
   *
   * @param skeleton The unchanged rig used by every pose of this operation.
   * @returns A full-pose clamp borrowing only operation-scoped rig metadata,
   *   carrying its one-joint clamp (`IPrepared.joints`) and that clamp's
   *   angle-taking form (`IPrepared.values`) as its own members.
   */
  export function prepareClampPose(
    skeleton: IAutoMovieSkeleton,
  ): IAutoMovieClampPose.IPrepared {
    return prepareClampPoseOwner(skeleton);
  }

  /**
   * Prepare one joint's measure against its range of motion, each fault reported
   * to the caller with no message: the single owner of what counts as a ROM fault
   * and how far past the limit it lies, read by the pose gate
   * ({@link prepareValidateJointRom}), which words each fault, and by the solvers'
   * candidate ranking (`prepareJointRomOvershoot`), which only sums them.
   *
   * Faults are reported in axis order (flexion, abduction, twist), then the
   * combined swing. A `null` angle is rest and reports nothing on its own axis;
   * `0` reports nothing on an immobile (`null`) axis, whose rest it is, but is
   * measured against a range that excludes it. An angle on an immobile axis
   * overshoots by its whole magnitude, and one outside its interval by its
   * distance to the nearer bound. The swing is the coupling of flexion and
   * abduction, a `null` axis contributing its actual rotation, `0`, and
   * overshoots by what it exceeds `swingDeg`.
   *
   * A ball joint whose constraint declares `swingTwist` is measured by its
   * rotation instead (`AutoMovieEngineSwingTwistRange`), in the frame of its
   * bone the caller's rig resolves (`rig`), or the humanoid tables'
   * (`AutoMovieEngineSwingTwistRange.of`): a `swing` fault by the degrees its
   * direction lies past the reach of its flexion and abduction ranges, then a
   * `twist` fault by the degrees its turn about its own axis lies past
   * `swingTwist.twist`. A bone with no axes in that frame keeps the three-angle
   * scan.
   *
   * @param bone The joint's bone.
   * @param constraint Ordered axis intervals and an optional swing cone.
   * @param rig The bone's frame as the caller's rig resolves it
   *   (`AutoMovieEngineSwingTwistRange.of(bone, skeleton)`); the humanoid
   *   tables' when absent.
   * @returns The reader of joint angles in the constraint's degree frame, `null`
   *   at rest, and of a report called once per fault with the faulted part, the
   *   measured value in degrees and its overshoot in degrees.
   */
  export function prepareScanJointRom(
    bone: AutoMovieHumanoidBone,
    constraint: IAutoMovieJointConstraint,
    rig?: IAutoMoviePreparedJointRotationFrame,
  ): IRomScan {
    return prepareScanJointRomOwner(bone, constraint, rig);
  }

  /**
   * One joint's scan: every fault reported in order, the rotation its angles were
   * read from given where the caller has it on the range's own frame.
   */
  export type IRomScan = IRomScanOwner;

  /** One fault's part, measured value and overshoot, both in degrees. */
  export type IRomReport = IRomReportOwner;

  /**
   * Prepare numerical scans for one bone's unchanged constraint and clinical
   * frame. Every input joint must name that bone. The canonical humanoid frame
   * remains the fallback when no rig is supplied, as in a direct scan. Creating
   * the scorer admits no axis or angle; the first gated candidate admits its
   * basis at the original composition site. Later candidates share only that
   * basis and their pure axis factors, while all checks, swing/twist readings
   * and ordered additions still run.
   *
   * Preparation is constant work. One closure owns one optional prepared frame
   * and lazy joint composer for this synchronous operation, released with the
   * scorer. No joint, quaternion result or target history is cached.
   *
   * The same private fault scan evaluates every candidate, with its checks
   * before any composition. Only the gated frame and composition factors are
   * prepared, without duplicating interval, cone or swing-twist fault rules.
   * Canonical fallback, ordered additions and tolerances remain unchanged.
   * Exact unchanged bone/constraint/axes/frame inputs justify that preparation;
   * each candidate still owns its fresh outer product and actual reading.
   *
   * A caller that read the joint's angles off a rotation, on a basis and rest
   * frame that are the range's own (`readsSwingTwistFrame`), passes that
   * rotation: a gated joint's range then reads it instead of the rotation its
   * angles compose back to, the same rotation up to the rounding of the round
   * trip, and composes nothing.
   */
  export function prepareJointRomScan(
    bone: AutoMovieHumanoidBone,
    constraint: IAutoMovieJointConstraint,
    rig?: IAutoMoviePreparedJointRotationFrame,
  ): (joint: IAutoMovieJointPose, rotation?: IAutoMovieQuaternion) => number {
    return prepareJointRomScanOwner(bone, constraint, rig);
  }

  /**
   * The same overshoot sum for one bone gated by swing and twist, read from the
   * joint's rotation alone: what `prepare`'s scorer returns for a joint whose
   * angles were read off that rotation on the range's own basis and rest frame
   * (`readsSwingTwistFrame`), the gate's swing then twist faults in their
   * order, with no angles to read. Null for an unconstrained or ungated bone,
   * whose scan reads the angles themselves.
   *
   * @param bone The bone.
   * @param constraint Its effective ROM.
   * @param rig Its frame as the caller's rig resolves it; the humanoid tables'
   *   when absent.
   * @returns The scorer of a rotation, degrees, or null.
   */
  export function prepareRotatedJointRomScan(
    bone: AutoMovieHumanoidBone,
    constraint: IAutoMovieJointConstraint | null,
    rig?: IAutoMoviePreparedJointRotationFrame,
  ): ((rotation: IAutoMovieQuaternion) => number) | null {
    return prepareRotatedJointRomScanOwner(bone, constraint, rig);
  }

  /**
   * Prepare the conversion of rig degrees to clinical = sign * rig + neutral.
   * Null rest remains null and an absent frame preserves the angle.
   */
  export function prepareToClinicalAngle(
    frame: IAutoMovieAxisFrame | undefined,
  ): (rig: number | null) => number | null {
    return prepareClinicalAngleReader(frame);
  }

  /**
   * Prepare the conversion of clinical degrees to rig = (clinical - neutral) /
   * sign. Null rest remains null and an absent frame preserves the angle.
   */
  export function prepareToRigAngle(
    frame: IAutoMovieAxisFrame | undefined,
  ): (clinical: number | null) => number | null {
    return prepareRigAngleReader(frame);
  }

  /**
   * Borrow a nonnull supplied override, otherwise the default humanoid
   * constraint, otherwise null. Null override means fallback rather than
   * explicit disablement; this lookup validates no numerical bounds.
   */
  export function getConstraint(
    bone: AutoMovieHumanoidBone,
    override: IAutoMovieJointConstraint | null,
  ): IAutoMovieJointConstraint | null {
    return readJointRomConstraint(bone, override);
  }

  /**
   * Convert clinical degree interval endpoints by (clinical - neutral) / sign
   * and reorder mirrored bounds. Null axes remain immobile and absent frames
   * retain range identity. swingDeg is carried as the existing rest-deviation
   * policy; arbitrary neutral shifts do not prove clinical swing-metric
   * invariance.
   */
  export function restRelativeConstraint(
    clinical: IAutoMovieJointConstraint,
    frame: IAutoMovieRestFrame,
  ): IAutoMovieJointConstraint {
    return convertRestRelativeConstraint(clinical, frame);
  }

  /**
   * Compute combined orthogonal-axis swing as 2 * acos(cos(flexion/2) *
   * cos(abduction/2)), with degree inputs/output. Finite representable
   * arithmetic returns the closed range [0, 360]; multi-turn inputs are
   * periodic and are not universally monotonic from zero.
   */
  export function swingConeAngle(flexion: number, abduction: number): number {
    return readSwingConeAngle(flexion, abduction);
  }

  /**
   * Prepare, from a feasible anchor toward an outside endpoint, the greatest parameter
   * read whose swing stays inside the cone, to the width forty bisections leave
   * (`HALVINGS`). The swing along the segment is continuous, so the bracket is
   * closed by false position and whatever width that leaves by bisection
   * (`bracketedCrossing`); the retained lower end is a parameter actually read
   * inside the cone. The largest-boundary interpretation requires monotonic
   * swing on that segment, a premise current admission does not prove for
   * unrestricted multi-turn overrides. An already admitted endpoint returns
   * one.
   */
  export function prepareSwingConeBlend(
    anchorFlexion: number,
    anchorAbduction: number,
    swingDeg: number,
  ): (flexion: number, abduction: number) => number {
    return prepareSwingConeBlendOwner(anchorFlexion, anchorAbduction, swingDeg);
  }

  /**
   * Prepare to append one bone's axis range/ROM violations and a combined swing
   * violation to the caller's collector. Null angles mean rest and contribute
   * zero to swing; immobile axes admit null/zero. Field paths and degree
   * overshoots preserve correction provenance, while constraint admission is
   * separate.
   *
   * @param bone The joint's bone.
   * @param constraint Its range.
   * @param rig Its frame as the caller's rig resolves it, when supplied.
   * @returns The reader of the joint, its field path and the collector.
   */
  export function prepareValidateJointRom(
    bone: AutoMovieHumanoidBone,
    constraint: IAutoMovieJointConstraint,
    rig?: IAutoMovieValidateJointRom.IProps["rig"],
  ): (
    joint: IAutoMovieJointPose,
    path: string,
    collector: IAutoMovieViolationAppendSink,
  ) => void {
    return prepareValidateJointRomOwner(bone, constraint, rig);
  }

  /**
   * Read the fixed humanoid bone partition for lowerBody, upperBody and head.
   * Face owns expression channels and returns no bones; fullBody returns their
   * union. Fixed partition arrays are borrowed readonly values.
   */
  export function bodyRegionBones(
    region: AutoMovieBodyRegion,
  ): readonly AutoMovieHumanoidBone[] {
    return bodyRegionBonesOwner(region);
  }

  /**
   * Prepare an admitted motion root's frame through the context's staged rigid
   * world frame. Missing motion or a null sampled root gives null. Output
   * rotation and heading include the motion root; root scale is not represented.
   *
   * @param context The actor's context.
   * @param motion Its motion.
   * @returns The reader of a shot-local time, seconds.
   */
  export function prepareResolveActorWorldFrame(
    context: IAutoMovieActorContext,
    motion: IAutoMovieMotion | undefined,
  ): (t: number) => IAutoMovieActorWorldFrame | null {
    return prepareResolveActorWorldFrameOwner(context, motion);
  }

  /**
   * Prepare a bone action target's place, world metres, on its actor's rig and
   * sampled motion, or the rest pose when motion is absent. Non-bone targets, an
   * absent actor or rig or an absent resolved bone give null. Staged
   * heading/position are applied after pose-root FK exactly once.
   *
   * @param target The action's target.
   * @param context The context of the actor the target names, when there is one.
   * @param motion That actor's motion, when it has one.
   * @returns The reader of a shot-local time, seconds.
   */
  export function prepareResolveBoneTarget(
    target: IAutoMovieActionTarget,
    context: IAutoMovieActorContext | undefined,
    motion: IAutoMovieMotion | undefined,
  ): (t: number) => IAutoMovieVector3 | null {
    return prepareResolveBoneTargetOwner(target, context, motion);
  }

  /**
   * Resolve an action's explicit body region, else its gesture-kind default,
   * verb default, or fullBody. Head-only and whole-body gesture defaults match
   * the actual reference gesture channels; explicit overrides remain
   * authoritative.
   */
  export function actionRegion(
    action: IAutoMovieActionCall,
  ): AutoMovieBodyRegion {
    return actionRegionOwner(action);
  }

  /**
   * Measure a humanoid body from its canonical rest rig and physical profile:
   * the joint heights, spacings, segment lengths and extents that motion laws
   * scale from (`IAutoMovieBodyMeasure`).
   *
   * The rig must stand at its canonical T-pose rest with +Y up, facing +Z and
   * the floor at Y = 0, so every height is the rest height above that floor;
   * lengths are joint-centre distances. Extents (stature, head, feet, chest,
   * limb radii) are read from the profile's colliders, and the hand breadth
   * across the hand colliders' knuckle line. Use
   * `measureAutoMovieHumanoidBodyWithSurfaces` when the body's surfaces are
   * needed too, so both are read in one pass.
   *
   * @param skeleton The rig at its canonical rest, metres.
   * @param profile The physical profile on the rig's bones.
   * @param neutral Prepared neutral collider bounds to reuse; read from the
   *   profile when omitted.
   * @returns The body's measure, metres and kilograms.
   * @throws {Error} When the rig lacks a humanoid bone the measure reads, or
   *   the profile lacks the segment of one.
   */
  export function measureAutoMovieHumanoidBody(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
    neutral?: readonly IHumanoidNeutralBounds[],
  ): IAutoMovieBodyMeasure {
    return measureHumanoidBody(skeleton, profile, neutral);
  }

  /**
   * Derive measure then surfaces with one synchronous unchanged-profile scope.
   * Bound preparation performs no shape work before its original observation;
   * source geometry must remain unchanged for the duration of this call. Both
   * returned records retain their ordinary independent ownership.
   */
  export function measureAutoMovieHumanoidBodyWithSurfaces(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
  ): AutoMovieEngineKinematics.IMeasuredBody {
    return measureHumanoidBodyWithSurfaces(skeleton, profile);
  }

  /**
   * Resolve every anatomical region and contact socket of a canonical humanoid
   * onto its collision shapes, as bone-local frames that follow any pose.
   *
   * The rig must rest in the canonical VRM T-pose frame (+Y up, facing +Z, the
   * left toward +X). A region is defined by its bone, a station on the bone's
   * segment (a share of the way from the bone's joint toward a child joint, or
   * the centre of the bone's colliders) and an outward direction in the rest
   * frame; its point is where a ray from the station along the direction leaves
   * the bone's colliders (exact ray exits of spheres, capsules and boxes; the
   * colliders are convex and closed, so the union's exit is the largest and a
   * station on a face counts as inside), and its normal is the outward normal of
   * the collider it leaves there (surfaceNormal): the authored direction only
   * finds the point, as a contact frame's normal is the collision geometry's. A
   * normal read from the direction instead stood up to 44 degrees off the surface
   * (the nape's 24), so a palm laid flat on it sank its heel 14.8 mm into the
   * neck. This is how authored hit and touch locations are placed on character
   * physics bodies in game engines (a bone plus a local offset on its collider),
   * generalised so the offset comes from the body's own shapes and fits any size.
   * The palm, sole, heel and seat regions share their sockets' points, and every
   * digit's tip and pad ride its distal phalanx
   * (`humanoidDigitSurfaces`): the tip the exit of a ray along the
   * phalanx, the pad that of a ray from its middle toward the palm. Sockets of
   * the foot, seat and back are read from the exact axis bounds of their
   * segment's colliders at rest (heel at the back of the sole, ball under the toe
   * joint, toe at the front, sole at the middle, seat under the pelvis, back
   * behind the thorax; the instep where a ray up from midway between the ankle
   * and the toe joint leaves the foot's colliders, normal up; when the profile
   * gives the toes their own segment, the toe
   * socket is the front of the toes' colliders on the sole's plane and rides the
   * toes bone, so it bends at the ball and bears when the heel rises about the
   * toes' joint); the palm is the ray exit below the palm's middle, the grip lies
   * 0.025 m out from it, the radius of a 50 mm handle, the power grip's optimal
   * handle size (Grant, Habes and Steward 1992), and the fist lies 0.012 m ahead
   * of the middle knuckle, the metacarpal head's radius.
   *
   * A frame is bone-local: `point` and `normal` (and a socket's `forward`) are
   * expressed in the bone's rest frame relative to its joint, so its world frame
   * under any pose is the bone's world position plus its world rotation applied
   * to them.
   *
   * Bilateral regions and sockets (and the spleen, the liver's twin) use the
   * exact median reflection of their right twin. Stock feet whose plant sites
   * differ across sides retain the frames measured on each foot's own hulls.
   * @param skeleton The canonical rig.
   * @param profile Its physical profile, segments keyed by rig bones.
   * @param neutral Optional genuine internal unchanged-profile bounds epoch,
   * owned and released by measureAutoMovieHumanoidBody.withSurfaces.
   * @returns Every region and socket.
   * When a bone or segment a definition needs is missing, or a
   * ray misses its colliders.
   */
  export function resolveAutoMovieHumanoidSurfaces(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
    neutral?: readonly IHumanoidNeutralBounds[],
  ): IAutoMovieHumanoidSurfaces.ISurfaces {
    return resolveHumanoidSurfaces(skeleton, profile, neutral);
  }

  /**
   * Prepare a frame's fresh world point in metres, with no direction reads.
   * Parent-position reference is read before rotation; its XYZ sums follow the
   * same order.
   */
  export function prepareResolveAutoMovieHumanoidSurfacePoint(
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): (
    bone: Pick<IAutoMovieResolvedBone, "worldPosition" | "worldRotation">,
  ) => IAutoMovieVector3 {
    return prepareResolveHumanoidSurfacePoint(frame);
  }
  /**
   * Prepare a frame's fresh world normal; no point, parent position or forward
   * field is observed.
   */
  export function prepareResolveAutoMovieHumanoidSurfaceNormal(
    frame: Pick<IAutoMovieHumanoidSurfaces.IFrame, "normal">,
  ): (bone: Pick<IAutoMovieResolvedBone, "worldRotation">) => IAutoMovieVector3 {
    return prepareResolveHumanoidSurfaceNormal(frame);
  }
  /**
   * Prepare a bone-local point and normal's place in world coordinates.
   */
  export function prepareResolveAutoMovieHumanoidSurfacePointNormal(
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): (
    bone: Pick<IAutoMovieResolvedBone, "worldPosition" | "worldRotation">,
  ) => Omit<IAutoMovieHumanoidSurfaces.IPlaceResult, "forward"> {
    return prepareResolveHumanoidSurfacePointNormal(frame);
  }
  /**
   * Prepare a complete bone-local surface frame's place in world coordinates.
   *
   * @param frame The bone-local frame.
   * @returns The reader of the bone's resolved world placement: world point
   *   (metres) and unit normal.
   */
  export function prepareResolveAutoMovieHumanoidSurfacePlace(
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): (
    bone: Pick<IAutoMovieResolvedBone, "worldPosition" | "worldRotation">,
  ) => IAutoMovieHumanoidSurfaces.IPlaceResult {
    return prepareResolveHumanoidSurfacePlace(frame);
  }
  /**
   * Whether the named region is defined by a ray exit.
   *
   * @param region The region.
   * @returns False for the palms, soles, heels, seat and the digits' tips and pads, which take a socket's point or a phalanx's line.
   */
  export function resolveAutoMovieHumanoidSurfaceRayed(
    region: AutoMovieHumanoidRegion,
  ): boolean {
    return resolveHumanoidSurfaceRayed(region);
  }
  /**
   * Prepare a surface frame offset on its tangent plane.
   *
   * @param skeleton The canonical rig.
   * @param profile Its physical profile, segments keyed by rig bones.
   * @param region A region placed by a ray: every region but the palms, soles, heels, seat and the digits' tips and pads.
   * @returns The reader of the offset on the region's tangent plane: the
   *   bone-local frame of the surface point.
   * @throws {Error} When the region is not placed by a ray, or a bone or segment it needs is missing.
   */
  export function prepareResolveAutoMovieHumanoidSurfaceOffset(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
    region: AutoMovieHumanoidRegion,
  ): (
    tangent: IAutoMovieHumanoidSurfaces.ITangent,
  ) => IAutoMovieHumanoidSurfaces.IFrame {
    return prepareResolveHumanoidSurfaceOffset(skeleton, profile, region);
  }
  /**
   * Read the mirrored partner of a surface region, when it has one.
   *
   * @param region The region.
   * @returns Its right twin, when it is a left region.
   */
  export function resolveAutoMovieHumanoidSurfaceTwin(
    region: AutoMovieHumanoidRegion,
  ): AutoMovieHumanoidRegion | undefined {
    return resolveHumanoidSurfaceTwin(region);
  }
  /**
   * Whether a surface region lies on the body's median plane.
   *
   * @param region The region.
   * @returns Whether it is median.
   */
  export function resolveAutoMovieHumanoidSurfaceMedian(
    region: AutoMovieHumanoidRegion,
  ): boolean {
    return resolveHumanoidSurfaceMedian(region);
  }
  /**
   * Center a surface frame on the median plane.
   *
   * @param frame The frame.
   * @returns The frame, its own mirror image.
   */
  export function resolveAutoMovieHumanoidSurfaceCentred(
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): IAutoMovieHumanoidSurfaces.IFrame {
    return resolveHumanoidSurfaceCentred(frame);
  }
  /**
   * A frame's mirror image in the median plane: on the other side's bone, its
   * point, normal and forward with their lateral component negated. A rest
   * frame mirrored across the median plane (`M R M`) maps a bone-local vector
   * to the same vector with its lateral component negated, so the mirror is
   * exact.
   * @param frame The frame.
   * @returns Its mirror image.
   */
  export function resolveAutoMovieHumanoidSurfaceMirrored(
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): IAutoMovieHumanoidSurfaces.IFrame {
    return resolveHumanoidSurfaceMirrored(frame);
  }

  /**
   * Snapshot one mass model for a synchronous physical planning operation.
   *
   * Preparation validates SI model values and copies every local numeric
   * prerequisite. A prepared model therefore keeps its meaning if its source is
   * edited, while every requested posed bone is still read at its actual value.
   */
  export function prepareAutoMovieMassModel(
    source: IAutoMovieResolveCenterOfMass.IModel,
  ): IPreparedMassModel {
    return prepareMassModel(source);
  }
  /**
   * A prepared mass model from {@link prepareAutoMovieMassModel}: a snapshot of
   * the model's numbers that later edits of its source leave unchanged.
   */
  export type IPreparedMassModel = IPreparedMassModelOwner;

  /** A body's measure and its surfaces, read in one pass. */
  export type IMeasuredBody = IMeasuredBodyOwner;

  /**
   * Exact axis bounds in world metres; every outward copy owns its vectors.
   */
  export type IHumanoidNeutralBounds = IHumanoidNeutralBoundsOwner;
  /**
   * Resolve a body's mass model: every profile segment's mass and centre of mass
   * as a point riding its bone, so the whole-body centre of mass of any pose is
   * the mass-weighted mean of those points (the segmental method of biomechanics,
   * Winter, Biomechanics and Motor Control of Human Movement, ch. 4).
   *
   * A segment's centre of mass is read at rest from its neutral frame and stored
   * relative to its bone's rest joint in the bone's rest frame, the same
   * bone-local convention as the surface frames, so posing it is the bone's world
   * position plus its world rotation applied to the stored point.
   * @param skeleton The rig.
   * @param profile Its physical profile, segments keyed by rig bones.
   * @returns The mass model.
   * When a segment's bone is not in the rig or the profile has no
   * positive mass.
   */
  export function resolveAutoMovieCenterOfMass(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
  ): IAutoMovieResolveCenterOfMass.IModel {
    return resolveCenterOfMass(skeleton, profile);
  }
  /** Pendulum length as a share of hip height. */
  export const AUTO_MOVIE_CENTER_OF_MASS_PENDULUM: number = CENTER_OF_MASS_PENDULUM;
  /**
   * Derive this profile's bone-local model against a genuine immutable rig. The
   * producer supplies actual root-null, identity-articulation rest frames with
   * the ordinary parent-first arithmetic, then the same segmental constructor
   * performs all original missing-bone and positive-mass checks. Later
   * source-rig edits do not alter that snapshot; recreate the body/rig to adopt
   * them. The profile is read currently and must belong to that rig. Public
   * rig.resolve replacement cannot inject derived frames here. Fresh rest
   * copies and their map are call-local; model points/axes are fresh, and
   * principal moments retain their original profile ownership.
   */
  export function resolveAutoMovieCenterOfMassFromRig(
    rig: IAutoMovieSkeletonPoseResolution.IRig,
    profile: IAutoMoviePhysicalProfile,
  ): IAutoMovieResolveCenterOfMass.IModel {
    return resolveCenterOfMassFromRig(rig, profile);
  }
  /**
   * Pendulum length as a share of hip height.
   *
   * @param hipHeight The body's hip height, metres.
   * @returns The pendulum's length, metres.
   */
  export function resolveAutoMovieCenterOfMassPendulum(
    hipHeight: number,
  ): number {
    return resolveCenterOfMassPendulum(hipHeight);
  }
  /**
   * Inverted-pendulum frequency at a hip height.
   *
   * @param length The pendulum's length, metres; positive.
   * @param gravity Gravitational acceleration, m/s²; 9.80665 when absent.
   * @returns Radians per second.
   * @throws {Error} When the length or gravity is not positive.
   */
  export function resolveAutoMovieCenterOfMassFrequency(
    length: number,
    gravity?: number,
  ): number {
    return resolveCenterOfMassFrequency(length, gravity);
  }
  /**
   * Prepare a model's centre of mass under a resolved pose.
   *
   * @param model The mass model.
   * @returns The reader of the posed bones, world frame: the centre of mass,
   *   world metres.
   * @throws {Error} When a segment's bone is not posed.
   */
  export function prepareResolveAutoMovieCenterOfMassPlace(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 {
    return prepareResolveCenterOfMassPlace(model);
  }
  /**
   * Prepare one segment's bone-local centre posed in the bone's common frame, metres.
   *
   * The caller supplies this segment's bone with a unit world rotation and owns
   * missing-bone admission. Quaternion rotation returns a fresh point, so
   * adding worldPosition before that point in each component preserves the
   * placement arithmetic without copying another vector. Neither the segment's
   * local point nor any bone field is changed or retained.
   */
  export function prepareResolveAutoMovieCenterOfMassPoint(
    segment: IAutoMovieResolveCenterOfMass.ISegment,
  ): (bone: IAutoMovieResolvedBone) => IAutoMovieVector3 {
    return prepareResolveCenterOfMassPoint(segment);
  }
  /**
   * Prepare the model's mass-weighted centre from already posed segment points.
   *
   * Placement and momentum use the same segment-order sum and total mass. The
   * reader is called once per segment in model order, with its index, and
   * returns a centre in the caller's common frame, metres. Neither the reader
   * nor its points are retained; admission remains with its caller.
   */
  export function prepareResolveAutoMovieCenterOfMassMean(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (
    read: (
      segment: IAutoMovieResolveCenterOfMass.ISegment,
      index: number,
    ) => IAutoMovieVector3,
  ) => IAutoMovieVector3 {
    return prepareResolveCenterOfMassMean(model);
  }
  /**
   * Prepare the extrapolated centre of mass (XCoM) of Hof, Gazendam and Sinke (2005,
   * "The condition for dynamic stability", J. Biomech. 38): the centre of mass
   * plus its velocity over the inverted pendulum's eigenfrequency, `x + v / ?0`
   * with `?0 = sqrt(g / l)` (`frequency`), where `l` is the pendulum length
   * (Hof takes the leg length, `pendulum`).
   *
   * The scaled velocity is fresh, so the same ordered centre-plus-offset sums
   * reuse it without another vector or any mutation of either input.
   * @param length The pendulum length, metres; positive.
   * @param gravity Gravitational acceleration, m/s²; standard gravity
   * (`AutoMovieEngineGravity.STANDARD`) when absent.
   * @returns The reader of the centre of mass, world metres, and its velocity,
   * metres per second: the extrapolated centre of mass, world metres.
   * When the length or gravity is not positive.
   */
  export function prepareResolveAutoMovieCenterOfMassExtrapolate(
    length: number,
    gravity?: number,
  ): (com: IAutoMovieVector3, velocity: IAutoMovieVector3) => IAutoMovieVector3 {
    return prepareResolveCenterOfMassExtrapolate(length, gravity);
  }
  /**
   * Prepare the margin of stability against a support hull.
   *
   * @param support The support contact points, world metres.
   * @returns The reader of the point, world metres, its height ignored: the
   *   signed margin, metres.
   * @throws {Error} When there is no support point.
   */
  export function prepareResolveAutoMovieCenterOfMassMargin(
    support: readonly IAutoMovieVector3[],
  ): (point: IAutoMovieVector3) => number {
    return prepareResolveCenterOfMassMargin(support);
  }

  /**
   * Prepare linear and angular momentum of a posed body from two of its poses an
   * interval apart, at the interval's middle, read from the mass model
   * `resolveAutoMovieCenterOfMass` builds once per body: every profile segment a
   * rigid part riding its bone, with its mass, centre and principal inertia.
   *
   * Airborne rotation, the response to an impulse and a pair's balance read the
   * momenta and the composite tensor about the centre of mass (#3422). Units are
   * kilograms, metres and seconds: linear momentum in kg m/s, angular momentum in
   * kg m²/s, in the frame the bones are given in (the world, or a root's own
   * frame when a caller passes root-frame bones).
   *
   * Each segment's velocity is the chord of its centre over the interval and its
   * angular velocity the rotation vector of its relative turn `Q1 Q0⁻¹`, taken on
   * the shorter arc (`AutoMovieEngineMotionSampling.samplePoseVelocityRotationVector`), over the interval:
   * both are central differences about the middle, with second-order error in
   * the interval for sufficiently smooth segment trajectories. Each segment's
   * position and principal frame are read at the middle (the mean of its centres
   * and the half-way slerp of its frames), and the angular momentum about the
   * middle's centre of mass is `Σ m (c - C) × v + R diag(I) Rᵀ ω`, the segments'
   * orbital and spin momenta. A rigid turn of the whole body by `θ` over the
   * interval introduces an `O(θ²)` orbital error through the mean positions and
   * velocity chords. The logarithmic spin rate has no such universal scalar bias,
   * and the complete relative momentum error depends on the mass distribution and
   * motion; this stencil does not certify a relative error budget for a chosen
   * interval.
   * @param model The body's mass model.
   * @returns The reader of the posed bones at the interval's start and at its
   * end and the interval's length, seconds, positive: the momenta.
   * When the interval is not positive or a segment's bone is not
   * posed in both.
   */
  export function prepareResolveAutoMovieMomentum(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (
    before: IAutoMovieResolvedBones,
    after: IAutoMovieResolvedBones,
    duration: number,
  ) => IAutoMovieBodyMomentum {
    return prepareResolveMomentum(model);
  }

  /**
   * One model's parts and whole-body centre at the same posed instant.
   *
   * Both use the bones' common frame and the model's segment order. The caller
   * owns this reduction and must not combine it with a different model or
   * mutate it while its interval or tensor is being read.
   */
  export type IPosedBody = IPosedBodyOwner;

  /**
   * Linear/angular momentum at a measurement instant; the two-pose entry
   * measures at its interval's middle.
   */
  export type IMomentumMeasure = IMomentumMeasureOwner;

  /**
   * A tensor's principal frame.
   */
  export type IPrincipalMassFrame = IPrincipalMassFrameOwner;
  /**
   * Prepare to pose each segment and reduce its transformed centre in one ordered pass
   * through the mass model. The returned parts and centre serve interval
   * momentum and composite inertia without a second centre transform. Missing
   * bones retain parts' admission error. The result owns fresh posed records
   * and retains no bone map or reader.
   */
  export function prepareResolveAutoMovieMomentumPose(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (
    bones: IAutoMovieResolvedBones,
  ) => AutoMovieEngineKinematics.IPosedBody {
    return prepareResolveMomentumPose(model);
  }
  /**
   * Prepare to reduce the interval's momentum from two poses of the same model.
   *
   * Endpoint centres, per-part chords, shortest-arc angular differences,
   * midpoint frames and segment summation order match the bone-map entry.
   * The interval must be positive; callers supply this model's ordered posed
   * reductions in the same frame. The interval reciprocal serves every rate and
   * scalar orbital coordinates preserve each original product, cross difference
   * and segment addition. Scaling mutates only fresh vector results; neither
   * endpoint is changed or retained by the numeric momentum.
   *
   * States endpoint order, common frame, positive seconds, original arithmetic
   * and fresh-result ownership. The shared reduction uses central chord
   * velocities, shortest-arc angular differences and the sum of each part's
   * orbital and spin angular momentum about the whole-body midpoint centre. The
   * raw entry delegates to the same reduction as the optional prepared interval
   * reader without retaining a workspace. Preserves positive-interval
   * admission, model order, complete orbital/spin contributions and their
   * existing floating-point association. One O(S) segment pass plus
   * constant-size centre and linear-momentum output for S ordered parts; the
   * raw path prepares no cross-query cache. Both endpoints' already transformed
   * centres serve the centre and orbital terms; repeated-query quaternion work
   * is available only through an explicitly owned prepared reader. Borrows
   * endpoints for the synchronous reduction and returns fresh numeric momentum
   * records without holding a pose, model or handle.
   */
  export function prepareResolveAutoMovieMomentumBetween(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (
    before: AutoMovieEngineKinematics.IPosedBody,
    after: AutoMovieEngineKinematics.IPosedBody,
    duration: number,
  ) => AutoMovieEngineKinematics.IMomentumMeasure {
    return prepareResolveMomentumBetween(model);
  }
  /**
   * Prepare a body's inertia tensor at a posed state.
   *
   * @param model The body's mass model.
   * @returns The reader of the posed bones: the symmetric tensor, kg m².
   * @throws {Error} When a segment's bone is not posed.
   */
  export function prepareResolveAutoMovieMomentumInertia(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (bones: IAutoMovieResolvedBones) => number[][] {
    return prepareResolveMomentumInertia(model);
  }
  /**
   * Read the principal frame and moments of an inertia tensor.
   *
   * @param tensor A symmetric 3x3 tensor.
   * @returns Its principal frame.
   * @throws {Error} When every entry is zero.
   */
  export function resolveAutoMovieMomentumPrincipal(
    tensor: readonly (readonly number[])[],
  ): IAutoMoviePrincipalTensorFrame {
    return resolveMomentumPrincipal(tensor);
  }
  /**
   * Prepare an inertia tensor's product with an angular velocity.
   *
   * @param tensor A 3x3 tensor.
   * @returns The reader of the vector: the product.
   */
  export function prepareApplyAutoMovieMomentumTensor(
    tensor: readonly (readonly number[])[],
  ): (v: IAutoMovieVector3) => IAutoMovieVector3 {
    return prepareApplyMomentumTensor(tensor);
  }
  /**
   * Prepare each segment's contribution to whole-body momentum.
   *
   * @param model The body's mass model.
   * @returns The reader of the posed bones: the parts, in the bones' frame, in
   *   the model's segment order.
   * @throws {Error} When a segment's bone is not posed.
   */
  export function prepareResolveAutoMovieMomentumParts(
    model: IAutoMovieResolveCenterOfMass.IModel,
  ): (
    bones: IAutoMovieResolvedBones,
  ) => IAutoMovieCombinePhysicalMassProperties.IPart[] {
    return prepareResolveMomentumParts(model);
  }

  /** The `props` argument of `prepareImmobileAxisSwivels`. */
  export type IImmobileAxisSwivelsProps = IImmobileAxisSwivelsPropsOwner;
}
