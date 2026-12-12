import type { AutoMovieHumanoidBone } from "./AutoMovieHumanoidBone";
import type { IAutoMovieHelperDriverPose } from "./IAutoMovieHelperDriverPose";

/**
 * A pose-space driver of helper joints: radial basis interpolation of helper
 * articulations over the rotation of one humanoid bone, as pose space
 * deformation interpolates corrections between example poses.
 *
 * The driver reads `source`'s rotation from its rest, after the pose is
 * resolved, and compares it with each example's by `distance`, the arc
 * between the two rotations or between their swings or twists about the
 * source's twist axis. Interpolation weights solve the kernel matrix of the
 * examples, so each example pose yields weight one on itself and zero on the
 * others. Weights are clamped to `[0, 1]`, scaled to sum to one when
 * `normalize` is set or their sum exceeds one, and zeroed below `threshold`.
 * Each example's helper articulations are added to the pose in proportion to
 * its weight, so a frame's helpers depend on that frame's pose alone.
 *
 * In MetaHuman's body each RBF solver reads one driver joint's quaternion and
 * outputs helper joint transforms; this record carries one such solver.
 *
 * References: J. P. Lewis, M. Cordner and N. Fong, "Pose space deformation: a
 * unified approach to shape interpolation and skeleton-driven deformation",
 * SIGGRAPH 2000, doi:10.1145/344779.344862. Epic Games, Unreal Engine 5.8
 * MetaHuman plugin, `MetaHumanCharacter/Content/Optional/Body/FixedCompatibility`
 * DNA sections `rbfb` and `rbfe`.
 */
export interface IAutoMovieHelperDriver {
  /** Identifier, unique among the skeleton's drivers. */
  name: string;

  /** The humanoid bone whose rotation from its rest is read. */
  source: AutoMovieHumanoidBone;

  /**
   * How two rotations of `source` are compared: the arc between the
   * rotations, between their swings, or between their twists, about the
   * source's twist axis.
   */
  distance: "rotation" | "swing" | "twist";

  /**
   * The radial basis function of the distance `d` with width `radius`:
   * `gaussian` is `exp(-(d / radius)^2)`, `exponential` is
   * `exp(-d / radius)`, `linear` is `max(0, 1 - d / radius)`. RigLogic's
   * Gaussian, `exp(-d / r^2)` with `d` and `r` in radians, is `exponential`
   * with `radius` the degrees of `r^2` radians.
   */
  kernel: "gaussian" | "exponential" | "linear";

  /** Kernel width in degrees, finite and above zero. */
  radius: number;

  /**
   * Whether the weights are always scaled to sum to one; otherwise only a sum
   * above one is.
   */
  normalize: boolean;

  /** Weights at or below this are zeroed, finite in `[0, 1)`. */
  threshold: number;

  /**
   * Example poses, at least two, with distinct rotations. Their helper
   * articulations are what the driver adds at each.
   */
  poses: IAutoMovieHelperDriverPose[];
}
