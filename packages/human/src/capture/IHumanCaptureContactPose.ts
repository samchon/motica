import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
} from "@automovie/interface";

import type { IHumanSelfContactDeclaration } from "../internal/self-contact/IHumanSelfContactDeclaration";

/** One pose of `f1@contact-matrix` and the contacts it declares. */
export interface IHumanCaptureContactPose {
  /** Short pose identifier. */
  readonly name: string;

  /** The joints the pose moves, in clinical degrees. */
  readonly joints: readonly IAutoMovieJointPose[];

  /**
   * Expression weights by ARKit channel or morph target name; every name any
   * pose of the matrix sets is cleared in the others.
   */
  readonly expression: Readonly<Record<string, number>>;

  /** The contacts the pose is expected to make. */
  readonly declarations: readonly IHumanSelfContactDeclaration[];

  /** Posed focus, minimum distance in metres and landmarks spanning the contact, or null for the whole figure. */
  readonly closeup: readonly [
    bone: AutoMovieHumanoidBone,
    distance: number,
    ...landmarks: AutoMovieHumanoidBone[],
  ] | null;

  /** Names of the `HUMAN_CAPTURE_BODY_VIEWS` the pose is drawn from. */
  readonly views: readonly string[];
}
