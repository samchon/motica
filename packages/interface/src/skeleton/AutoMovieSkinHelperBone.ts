import type { AutoMovieBodyHelperBone } from "./AutoMovieBodyHelperBone";

/**
 * Helper joints beyond the humanoid bones.
 *
 * The limb twist helpers follow the MPFB2 `01`/`02` limb split and the VRM 1.0
 * `VRMC_node_constraint` roll constraint convention, so motions stay on the
 * 55-bone humanoid vocabulary while proximal limb skin distributes twist
 * without collapse; a skin declares them in `IAutoMovieMeshSkin.rollHelpers`.
 *
 * The face helpers copy the MetaHuman face rig's tongue and eyelid joints; a
 * skeleton declares them in `IAutoMovieSkeleton.helpers` and a pose moves them
 * in `IAutoMoviePose.helpers`:
 *
 * | Helper | MetaHuman joint |
 * | --- | --- |
 * | `tongueRoot` | `FACIAL_C_Tongue1` |
 * | `tongueBody` | `FACIAL_C_Tongue2` |
 * | `tongueBodyDorsum` | `FACIAL_C_TongueUpper2` |
 * | `leftTongueBodyMargin`, `rightTongueBodyMargin` | `FACIAL_L_TongueSide2`, `FACIAL_R_TongueSide2` |
 * | `tongueBlade` | `FACIAL_C_Tongue3` |
 * | `tongueBladeDorsum` | `FACIAL_C_TongueUpper3` |
 * | `tongueBladeUnderside` | `FACIAL_C_TongueLower3` |
 * | `leftTongueBladeMargin`, `rightTongueBladeMargin` | `FACIAL_L_TongueSide3`, `FACIAL_R_TongueSide3` |
 * | `tongueTip` | `FACIAL_C_Tongue4` |
 * | `leftUpperLid`, `rightUpperLid` | `FACIAL_L_EyelidUpperA`, `FACIAL_R_EyelidUpperA` |
 * | `leftLowerLid`, `rightLowerLid` | `FACIAL_L_EyelidLowerA`, `FACIAL_R_EyelidLowerA` |
 *
 * The body helpers ({@link AutoMovieBodyHelperBone}) copy MetaHuman's body
 * twist and corrective joints the same way.
 *
 * Reference: Epic Games, MetaHuman DNA Calibration (8297ff1),
 * `data/dna_files/Ada.dna`, joint definitions.
 */
export type AutoMovieSkinHelperBone =
  | AutoMovieBodyHelperBone
  | "leftUpperArmTwist"
  | "leftLowerArmTwist"
  | "leftUpperLegTwist"
  | "rightUpperArmTwist"
  | "rightLowerArmTwist"
  | "rightUpperLegTwist"
  | "tongueRoot"
  | "tongueBody"
  | "tongueBodyDorsum"
  | "leftTongueBodyMargin"
  | "rightTongueBodyMargin"
  | "tongueBlade"
  | "tongueBladeDorsum"
  | "tongueBladeUnderside"
  | "leftTongueBladeMargin"
  | "rightTongueBladeMargin"
  | "tongueTip"
  | "leftUpperLid"
  | "rightUpperLid"
  | "leftLowerLid"
  | "rightLowerLid";
