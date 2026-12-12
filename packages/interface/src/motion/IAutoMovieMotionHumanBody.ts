import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSex } from "../human/AutoMovieHumanSex";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMoviePhysicalProfile } from "../physics/IAutoMoviePhysicalProfile";
import type { IAutoMovieClampPose } from "../pose/IAutoMovieClampPose";
import type { IAutoMovieHumanoidSurfaces } from "../pose/IAutoMovieHumanoidSurfaces";
import type { IAutoMovieResolveCenterOfMass } from "../pose/IAutoMovieResolveCenterOfMass";
import type { IAutoMovieResolvedJointAngles } from "../pose/IAutoMovieResolvedJointAngles";
import type { IAutoMovieSkeletonPoseResolution } from "../pose/IAutoMovieSkeletonPoseResolution";
import type { IAutoMovieSkeletonTopology } from "../pose/IAutoMovieSkeletonTopology";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieBodyMeasure } from "../skeleton/IAutoMovieBodyMeasure";
import type { IAutoMovieBone } from "../skeleton/IAutoMovieBone";
import type { IAutoMovieSkeleton } from "../skeleton/IAutoMovieSkeleton";
import type { IAutoMovieMotionHumanAuditTangleModel } from "./IAutoMovieMotionHumanAuditTangleModel";
import type { IAutoMovieMotionHumanColliders } from "./IAutoMovieMotionHumanColliders";
import type { IAutoMovieMotionHumanLimbReads } from "./IAutoMovieMotionHumanLimbReads";
import type { IAutoMovieMotionHumanStandUpright } from "./IAutoMovieMotionHumanStandUpright";
import type { IAutoMoviePrepareChainConstants } from "./IAutoMoviePrepareChainConstants";

/**
 * A performer's body as motion laws read it: the canonical VRM rig and its
 * physical profile, with the measure, the anatomical surfaces, the rig's
 * topology, rest joint positions, immutable FK prerequisites, bone-local mass
 * model and every solved quiet-stance property derived once when it is made.
 *
 * Any canonical humanoid serves: a Human adapted by
 * `AutoMovieHumanCanonicalBody.adapt` (the polygon man), an imported VRM
 * character with a profile, or any other rig in the canonical T-pose frame (+Y
 * up, facing +Z, the left toward +X). Laws scale every distance from the
 * measure, so the same law fits any stature and proportion.
 */
export interface IAutoMovieMotionHumanBody {
  /** The canonical rig at its T-pose rest. */
  skeleton: IAutoMovieSkeleton;

  /** The body this one's ranges were narrowed from; absent, it is its own. */
  source?: IAutoMovieMotionHumanBody;

  /** The physical profile on the rig's bones. */
  profile: IAutoMoviePhysicalProfile;

  /**
   * The person's sex, the stratum a law measured by sex reads (a sprinter's
   * centre of mass behind the line); absent for a rig with no human identity.
   */
  sex?: AutoMovieHumanSex;

  /** The anthropometric measure, metres and kilograms. */
  measure: IAutoMovieBodyMeasure;

  /** Regions and sockets as bone-local frames. */
  surfaces: IAutoMovieHumanoidSurfaces.ISurfaces;

  /** The rig's topology, shared by every fit. */
  topology: IAutoMovieSkeletonTopology;

  /** Immutable canonical FK prerequisites, prepared once with this body's rig. */
  poseResolution: IAutoMovieSkeletonPoseResolution.IRig;

  /**
   * Each limb's two-bone chain as the rig alone fixes it
   * (`prepareChainConstants`), read once: a fit places the chain under a pose
   * from these and the frame of the chain root's parent, and reads the rig
   * through the record's fit readers (`rig`), built for this body's merged axes
   * and the humanoid rest frames. A limb whose chain is not parent to child
   * twice has none.
   */
  chains: Readonly<
    Partial<
      Record<
        "leftArm" | "rightArm" | "leftLeg" | "rightLeg",
        IAutoMoviePrepareChainConstants.IConstants
      >
    >
  >;

  /**
   * The rig's range-of-motion projection of a whole pose
   * (`AutoMovieEngineKinematics.prepareClampPose`), built once on this body's
   * rig: every joint of the given pose clamped in order into a new pose,
   * carrying its one-joint clamp and that clamp's angle-taking form (`joints`,
   * `values`). Every consumer of the body's ordinary ROM reads this one; like
   * the FK prerequisites it describes the rig the body was made from.
   */
  projection: IAutoMovieClampPose.IPrepared;

  /**
   * The joints whose range clamp gives a record it issued back bit for bit and
   * that no writer of a resolved posture sets outside a clamp
   * (`humanSettledJoints`), read once from the rig: a plain displayed pose
   * keeps their records through its final clamp.
   */
  settled: readonly AutoMovieHumanoidBone[];

  /**
   * What each limb's fit reads of a pose (`humanLimbReads`), read once from the
   * rig: per limb and per whether the other arm is placed, the bones its
   * reduced pose keeps and the bound demand of its source read, for a goal
   * attached to no bone.
   */
  reads: IAutoMovieMotionHumanLimbReads.IReads;

  /**
   * The model the tangle audit reads a pose against: each collider segment's
   * probes, the related pairs, the rest and quiet-stance placements and every
   * ordered pair's reference depths, built once when the body is made from its
   * quiet stance.
   */
  tangle: IAutoMovieMotionHumanAuditTangleModel.IModel;

  /**
   * The rig's bound demand of every bone a collider rides, made once when the
   * body is made: a whole-body reader of the colliders or the mass reads a pose
   * through it.
   */
  colliderBones: IAutoMovieSkeletonPoseResolution.IBoneDemand;

  /**
   * The colliders at rest (HumanColliderPlacement.neutral), made once when the
   * body is made, left segments mirrored from their right twins, so a placement
   * of the posed body only turns and moves them.
   */
  colliders: IAutoMovieMotionHumanColliders.INeutral;

  /**
   * Bone-local mass/inertia model, derived once when the body is made from its
   * rig and profile.
   */
  massModel: IAutoMovieResolveCenterOfMass.IModel;

  /**
   * The body's quiet-stance alignment: its plumb-line trunk,
   * neck and level head and its forward lean, a property of the body solved
   * once when the body is made, from its rig and profile.
   */
  upright: IAutoMovieMotionHumanStandUpright.IAlignment;

  /**
   * The relaxed hanging arms' and hands' clinical angles, degrees:
   * the least shoulder abduction that leaves the relaxed
   * digits clear of the quiet stance, a property of the body solved once when
   * the body is made, from its rig and profile.
   */
  relaxed: Partial<
    Record<AutoMovieHumanoidBone, readonly [number, number, number]>
  >;

  /** Rest joint positions, canonical metres. */
  rest: readonly (IAutoMovieVector3 | undefined)[];

  /**
   * The rig's bone records by name, the first record of each name in the rig's
   * order, indexed once with the body.
   */
  bones: readonly (IAutoMovieBone | undefined)[];

  /**
   * Each side's shoulder clinical angles, degrees, of its unloaded hanging arm
   * (`AutoMovieMotionHumanBend.hanging`), the angles an elbow's strain is
   * measured from; solved once per side when the body is made, null when the
   * rig has no arm chain.
   */
  hanging: Record<AutoMovieHumanSide, IAutoMovieResolvedJointAngles | null>;

  /**
   * Each side's twist of a flat hand's thumb metacarpal that clears the thumb
   * of the palmar plane, degrees added to the flat shape's:
   * a property of the hand's own shape, solved once per side when the body is
   * made, read in a posture at the origin; zero when the flat thumb clears the
   * palm or its joint has no twist range.
   */
  flatThumb: Record<AutoMovieHumanSide, number>;
}
