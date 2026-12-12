import type { AutoMovieHumanoidBone } from "./AutoMovieHumanoidBone";

/**
 * The shares of a humanoid bone's twist and swing a helper turns by, as
 * MetaHuman's twist-swing setups turn twist and corrective-root joints.
 *
 * The source's rotation from its rest is split into a twist about its twist
 * axis and the swing of that axis (swing-twist decomposition). The helper
 * turns by `twist` of the twist and `swing` of the swing, each scaled along
 * its arc, swing after twist, in the source's rest axes. A helper that rides
 * the source's parent at the source's rest with `swing` 0.5 and `twist` 0
 * holds halfway through a swing and none of a twist, as
 * `upperarm_correctiveRoot_l` does.
 *
 * References: P. Dobrowolski, "Swing-twist decomposition in Clifford
 * algebra", 2015, arXiv:1506.05481, for the split. Epic Games, Unreal Engine
 * 5.8 MetaHuman plugin,
 * `MetaHumanCharacter/Content/Optional/Body/FixedCompatibility` DNA section
 * `twsw`, for the shares compared against.
 */
export interface IAutoMovieHelperTwistSwing {
  /** The humanoid bone whose rotation from its rest is split. */
  source: AutoMovieHumanoidBone;

  /** Share of the source's twist, finite in `[-1, 1]`. */
  twist: number;

  /** Share of the source's swing, finite in `[-1, 1]`. */
  swing: number;
}
