import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalProfile,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePhysicalSwingReferenceCompute } from "../internal/physical-span/preparePhysicalSwingReferenceCompute";
import { preparePhysicalSwingReferenceHang } from "../internal/physical-span/preparePhysicalSwingReferenceHang";
import { preparePhysicalSwingReferencePose } from "../internal/physical-span/preparePhysicalSwingReferencePose";
import { ratePhysicalSwingReference } from "../internal/physical-span/ratePhysicalSwingReference";

/** The swing reference's rates near lift-off. */
export namespace AutoMovieEnginePhysicalSwingReference {
  /**
   * A swinging limb's references near its lift-off: each of its chain's joints
   * drawn by a share from the relative rotation it actually stands at toward
   * the one fit to the swing's path, and the chain recomposed outward from its
   * parent's reference, so at share zero every joint's reference is its actual
   * angle and the swing's references are continuous at lift. A swing task's
   * reference starts at the foot's present placement when its contact is
   * removed (TSID, `remove_contact`), and a contact change is ramped rather
   * than switched (Kim, Jorgensen and Sentis 2018).
   *
   * @param joints The chain's joints, proximal first.
   * @returns The reader of the chain's reference poses, world, in the joints'
   *   order, from the reference pose of the first joint's parent, the chain's
   *   and that parent's actual poses and fitted poses, world, and the share in
   *   [0, 1].
   */
  export function prepareCompute(
    joints: readonly IAutoMoviePhysicalJoint[],
  ): (
    moment: AutoMovieEnginePhysicalSwingReference.IInput,
  ) => IAutoMovieRigidTransform[] {
    return preparePhysicalSwingReferenceCompute(joints);
  }

  /** A swing chain's actual and fitted poses and the share between them. */
  export interface IInput {
    /** The reference pose of the first joint's parent, world. */
    base: IAutoMovieRigidTransform;

    /** The chain's and its parent's actual poses by segment, world. */
    actual: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /** The chain's and its parent's fitted poses by segment, world. */
    fit: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /**
     * The share of the fitted poses, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    share: number;
  }

  /**
   * A lifted swing joint's reference rate: drawn from the joint's actual rate
   * toward the path's over `AutoMovieEnginePhysicalStanceBalance.FADE` after
   * lift-off, as its angle is, so the swing starts from the leg's present
   * state, position and velocity (Khadiv et al. 2017,
   * Section III-B: the swing planned from the foot's present state; TSID
   * `remove_contact`).
   *
   * @param input The joint's actual and path rates, radians per second in one
   *   frame, and the seconds since lift-off.
   * @returns The reference rate, radians per second, in that frame.
   */
  export function rate(input: IRateInput): IAutoMovieVector3 {
    return ratePhysicalSwingReference(input);
  }

  /**
   * A lifted swing chain fitted to a full foot pose, its endpoint at the goal
   * and its foot at the planned attitude, as the swing-foot task of whole-body
   * controllers is a pose (TSID `ex_4_walking`, an SE(3) swing task), the
   * height and the orientation specified apart (Pratt et al., M2V2, Section
   * VII-D1), by the analytical inverse kinematics of a leg (Kajita et al.,
   * Introduction to Humanoid Robotics, Section 2.5): the planned foot pose
   * places the ankle's centre; the joints above the ankle reach that point, the
   * knee's angle following from the hip-to-ankle distance alone, unique, the
   * hip's swivel continuing from the seed; and the ankle
   * takes the foot's remaining rotation relative to the shank, admitted to its
   * axes and limits, the turn it cannot take carried by the hip above it. The
   * chain starts from the seed's joint angles on the base's present pose;
   * contact carriers below the foot, a Human's toes, are held at their authored
   * angles to it.
   *
   * @param fixed The profile; the chain, first joint's child to the foot; the
   *   foot's local endpoint, metres; the iteration budget and the metre
   *   tolerance.
   * @returns The reader of the fitted poses of the chain and of the carriers
   *   below it, world, and the residual, metres, from the pose of the chain's
   *   parent, world; the seed poses whose joint angles start the fit; the
   *   authored poses whose joint angles hold the carriers below the foot; the
   *   endpoint goal, world metres; and the planned foot rotation, world.
   */
  export function preparePose(
    fixed: Pick<
      IPoseInput,
      "profile" | "chain" | "localPoint" | "iterations" | "tolerance"
    >,
  ): ReturnType<typeof preparePhysicalSwingReferencePose> {
    return preparePhysicalSwingReferencePose(fixed);
  }

  /**
   * How much further a swinging limb's lowest contact point hangs below its
   * endpoint at its planned attitude than when planted, metres, never negative:
   * the clearance a planned toe or heel would take, which the endpoint's goal
   * is raised by. The attitude is the plan's, not the foot's own, since a
   * swing's height and its foot's orientation are specified apart (Pratt et
   * al., M2V2, Section VII-D1): a foot pitched off its plan would otherwise
   * raise its own goal and chase it. A level swing foot,
   * planned at its planted attitude, hangs nothing.
   *
   * @param fixed The profile and the limb's contact carriers.
   * @returns The reader of the hang, metres, from the carriers' planned and
   *   planted world poses and the limb's endpoint at each, world metres.
   */
  export function prepareHang(
    fixed: Pick<IHangInput, "profile" | "carriers">,
  ): (moment: Omit<IHangInput, "profile" | "carriers">) => number {
    return preparePhysicalSwingReferenceHang(fixed);
  }

  /** The `input` argument of `rate`. */
  export interface IRateInput {
    /** The joint's actual rate, radians per second. */
    actual: IAutoMovieVector3;

    /** The path's rate, radians per second, in the frame of `actual`. */
    path: IAutoMovieVector3;

    /** The seconds since lift-off. */
    time: number;
  }

  /** The inputs of `preparePose` and its reader. */
  export interface IPoseInput {
    /** The body's physical profile. */
    profile: IAutoMoviePhysicalProfile;

    /** The chain's bones, the first joint's child to the foot. */
    chain: readonly string[];

    /** The pose of the chain's parent, world. */
    base: IAutoMovieRigidTransform;

    /** The seed poses by bone, whose joint angles start the fit. */
    seed: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /**
     * The authored poses by bone, whose joint angles hold the carriers below
     * the foot.
     */
    authored: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /** The endpoint goal, world metres. */
    goal: IAutoMovieVector3;

    /** The foot's local endpoint, metres; the foot's origin when omitted. */
    localPoint?: IAutoMovieVector3;

    /** The planned foot rotation, world. */
    rotation: IAutoMovieQuaternion;

    /** The iteration budget. */
    iterations: number;

    /** The residual tolerance, metres. */
    tolerance: number;
  }

  /** The result of `preparePose`'s reader. */
  export interface IPoseResult {
    /** The fitted poses of the chain and of the carriers below it, world. */
    targets: Record<string, IAutoMovieRigidTransform>;

    /** The endpoint's remaining distance from the goal, metres. */
    residual: number;
  }

  /** The inputs of `prepareHang` and its reader. */
  export interface IHangInput {
    /** The body's segments and joints. */
    profile: Pick<IAutoMoviePhysicalProfile, "segments" | "joints">;

    /** The limb's contact carriers. */
    carriers: readonly string[];

    /** A carrier's planned world pose by its place, if it has one. */
    planned: (place: number) => IAutoMovieRigidTransform | undefined;

    /** The limb's endpoint at the planned poses, world metres. */
    endpoint: IAutoMovieVector3;

    /** A carrier's planted world pose by its place, if it has one. */
    planted: (place: number) => IAutoMovieRigidTransform | undefined;

    /** The limb's endpoint at the planted poses, world metres. */
    rest: IAutoMovieVector3;
  }
}
