import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

/*
 * A ride's hands that take none of its grips (`HumanRide`): an arm its seated
 * entry poses by its joints, which the trunk carries, and an arm that keeps a
 * held prop where the entry displays it (`prepareHeldRideArms`), which the support
 * carries. An equestrian articulation bends the trunk over the pelvis and tips
 * the pelvis with the stride (the jump's two-point flexes the spine and chest
 * forward while the seat lifts), so a hand the chest carries swings back and
 * down into the thigh it rested on, and a hand the saddle carries is left
 * behind by the trunk it hangs from. Under an articulation both ride the pelvis
 * instead: the wrist, its turn and the elbow keep the places they had in the
 * seated posture's root frame, carried by the posture's root and heading at
 * each second.
 */
/**
 * A resting hand's wrist in the seated posture's root frame.
 */
export interface IRideRestingHandsRest {
  /**
   * The wrist from the seated root, in the seated heading's frame, metres.
   */
  offset: IAutoMovieVector3;

  /**
   * The hand's rotation in the seated heading's frame.
   */
  turn: IAutoMovieQuaternion;

  /**
   * The elbow from the seated root, in the seated heading's frame, metres:
   * the arm's bend hint, so the arm keeps the side its elbow was displayed
   * on.
   */
  elbow: IAutoMovieVector3;
}
