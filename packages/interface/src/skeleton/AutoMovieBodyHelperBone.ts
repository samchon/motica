/**
 * Body helper joints, MetaHuman's twist and corrective joints on a humanoid's
 * limbs, shoulders and chest; a skeleton declares them in
 * `IAutoMovieSkeleton.helpers`.
 *
 * A `*CorrectiveRoot` turns by half its bone's swing and none of its twist; a
 * `*Twist1` or `*Twist2` keeps a share of its bone's twist; the rest ride
 * those or a bone, and the skeleton's pose-space drivers slide, turn and
 * scale them. Each name takes a `left` or `right` prefix, and each matches
 * the MetaHuman joint of its side:
 *
 * | Helper | MetaHuman joint (left) |
 * | --- | --- |
 * | `ShoulderOuter`, `ShoulderScapula` | `clavicle_out_l`, `clavicle_scap_l` |
 * | `Pectoral`, `Latissimus` | `clavicle_pec_l`, `spine_04_latissimus_l` |
 * | `UpperArmCorrectiveRoot` | `upperarm_correctiveRoot_l` |
 * | `UpperArmBack`, `UpperArmFront`, `UpperArmInner`, `UpperArmOuter` | `upperarm_bck_l`, `upperarm_fwd_l`, `upperarm_in_l`, `upperarm_out_l` |
 * | `UpperArmTwist1`, `UpperArmTwist1Corrective` | `upperarm_twist_01_l`, `upperarm_twistCor_01_l` |
 * | `UpperArmTwist2`, `UpperArmTwist2Corrective` | `upperarm_twist_02_l`, `upperarm_twistCor_02_l` |
 * | `UpperArmTriceps`, `UpperArmBiceps` | `upperarm_tricep_l`, `upperarm_bicep_l` |
 * | `LowerArmCorrectiveRoot` | `lowerarm_correctiveRoot_l` |
 * | `LowerArmBack`, `LowerArmFront`, `LowerArmInner`, `LowerArmOuter` | `lowerarm_bck_l`, `lowerarm_fwd_l`, `lowerarm_in_l`, `lowerarm_out_l` |
 * | `LowerArmTwist1`, `LowerArmTwist2` | `lowerarm_twist_02_l`, `lowerarm_twist_01_l` |
 * | `WristInner`, `WristOuter` | `wrist_inner_l`, `wrist_outer_l` |
 * | `UpperLegCorrectiveRoot` | `thigh_correctiveRoot_l` |
 * | `UpperLegBack`, `UpperLegFront`, `UpperLegOuter`, `UpperLegInner` | `thigh_bck_l`, `thigh_fwd_l`, `thigh_out_l`, `thigh_in_l` |
 * | `UpperLegBackLower`, `UpperLegFrontLower` | `thigh_bck_lwr_l`, `thigh_fwd_lwr_l` |
 * | `UpperLegTwist1`, `UpperLegTwist1Corrective` | `thigh_twist_01_l`, `thigh_twistCor_01_l` |
 * | `UpperLegTwist2`, `UpperLegTwist2Corrective` | `thigh_twist_02_l`, `thigh_twistCor_02_l` |
 * | `LowerLegCorrectiveRoot` | `calf_correctiveRoot_l` |
 * | `LowerLegKnee`, `LowerLegKneeBack` | `calf_knee_l`, `calf_kneeBack_l` |
 * | `LowerLegTwist1`, `LowerLegTwist1Corrective` | `calf_twist_02_l`, `calf_twistCor_02_l` |
 * | `LowerLegTwist2` | `calf_twist_01_l` |
 * | `AnkleBack`, `AnkleFront` | `ankle_bck_l`, `ankle_fwd_l` |
 *
 * Reference: Epic Games, Unreal Engine 5.8 MetaHuman plugin,
 * `MetaHumanCharacter/Content/Optional/Body/FixedCompatibility`, the body
 * DNA's joint definitions.
 */
export type AutoMovieBodyHelperBone = `${"left" | "right"}${
  | "ShoulderOuter"
  | "ShoulderScapula"
  | "Pectoral"
  | "Latissimus"
  | "UpperArmCorrectiveRoot"
  | "UpperArmBack"
  | "UpperArmFront"
  | "UpperArmInner"
  | "UpperArmOuter"
  | "UpperArmTwist1"
  | "UpperArmTwist1Corrective"
  | "UpperArmTwist2"
  | "UpperArmTwist2Corrective"
  | "UpperArmTriceps"
  | "UpperArmBiceps"
  | "LowerArmCorrectiveRoot"
  | "LowerArmBack"
  | "LowerArmFront"
  | "LowerArmInner"
  | "LowerArmOuter"
  | "LowerArmTwist1"
  | "LowerArmTwist2"
  | "WristInner"
  | "WristOuter"
  | "UpperLegCorrectiveRoot"
  | "UpperLegBack"
  | "UpperLegFront"
  | "UpperLegOuter"
  | "UpperLegInner"
  | "UpperLegBackLower"
  | "UpperLegFrontLower"
  | "UpperLegTwist1"
  | "UpperLegTwist1Corrective"
  | "UpperLegTwist2"
  | "UpperLegTwist2Corrective"
  | "LowerLegCorrectiveRoot"
  | "LowerLegKnee"
  | "LowerLegKneeBack"
  | "LowerLegTwist1"
  | "LowerLegTwist1Corrective"
  | "LowerLegTwist2"
  | "AnkleBack"
  | "AnkleFront"}`;
