import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

/** An end-effector goal and the entry pose from which one limb key is fitted. */
export interface IHumanLimbKey {
  /** Whether the hand rests here, passes through or arrives at `velocity`. */
  type: "stop" | "pass" | "velocity";

  /** Action seconds. */
  time: number;

  /** The goal in the input's frame, its rotation the hand's or foot's. */
  goal: IAutoMovieHumanLimbGoal & { rotation: IAutoMovieQuaternion };

  /** A named knee places the bend and leaves the ankle turn to the fit. */
  freeAnkle?: true;

  /** Retain the fitted wrist that holds this material contact. */
  retainFittedWrist?: true;

  /** The grasp owning this key requires the assigned wrist frame. */
  fixedWrist?: true;

  /** A velocity key's rate arriving, metres per second in the goal's frame. */
  velocity?: IAutoMovieVector3;

  /** A velocity key's rate leaving; `velocity` when absent. */
  after?: IAutoMovieVector3;

  /** The body's pose at the key before the limb is fitted: its entry state. */
  pose: IAutoMoviePose;

  /** A verified swivel and twist, with the placed wrist in key coordinates. */
  fitted?: Pick<IAutoMovieSwivelSeed, "swivel" | "twist"> & {
    wrist?: IAutoMovieRigidTransform;
    wristAngles?: IAutoMovieVector3;
  };

  /** The input's world frame at the key; required with an input. */
  frame?: IAutoMovieRigidTransform;

  /** The arms already placed at the key, whose room the limb keeps. */
  placed?: readonly AutoMovieHumanSide[];
}
