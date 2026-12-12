/**
 * A strike at no target: the effector is driven to the virtual point (a
 * target of kind `none`, `IAutoMovieMotionTargetShadow`) and back with no
 * contact, as in shadow work and drills in the air. The limb is offered as a
 * weapon with its strike record, the point it planned, so a body standing in
 * its line stops it as a `stop` would; the strike's event at `at` is
 * `extended` instead of `contact`.
 */
export interface IAutoMovieMotionHumanWeaponExtend {
  /** The variant's tag. */
  type: "extend";
}
