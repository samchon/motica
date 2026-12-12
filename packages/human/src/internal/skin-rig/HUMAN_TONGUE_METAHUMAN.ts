import type { IHumanTongueMetaHuman } from "./IHumanTongueMetaHuman";

/**
 * MetaHuman's tongue rig.
 *
 * Basis: Derived. Read locally from the MetaHuman archetype face
 * (`SKM_Face.dna`, LOD 0, evaluated by RigLogic's joint rows under Epic's
 * licence; no mesh, weight or DNA data is kept), the eleven tongue joints
 * under `FACIAL_C_TeethLower` and the seventeen `CTRL_expressions.tongue*`
 * controls the tongue pose fields answer. Every law is the mean of the
 * person's left and the mirrored right, so the tongue is bilateral.
 *
 * - `axis`: the tip's distance from the furthest-back skinned point, 51.1 mm;
 *   `length`: the same tongue's length in `HUMAN_MOUTH_PRIOR_TONGUE`'s
 *   definition, 45.05 mm, so a tongue scales MetaHuman's slides by its own
 *   length over it.
 * - `joints`: the chain's sagittal offsets from the tip divided by anatomical
 *   length, and the remaining surface landmarks in local section coordinates
 *   (docs/sources/tongue-polar-interpolation.md). Each rest frame uses the
 *   turn about +Z (MetaHuman's every tongue joint turns only in the sagittal
 *   plane). `FACIAL_C_Tongue1` .. `FACIAL_C_Tongue4` are the chain;
 *   `FACIAL_C_TongueUpper2/3`, `FACIAL_C_TongueLower3` and
 *   `FACIAL_L_TongueSide2/3` hang off it.
 * - `weights`: the separable means of the weights MetaHuman's tongue vertices
 *   carry, by tenth of station and eighth of phase. `FACIAL_C_TongueUpper1`
 *   and `FACIAL_L_TongueSide1`, which no control moves apart from
 *   `FACIAL_C_Tongue1`, weigh `tongueRoot`; `FACIAL_L_TongueSide4`, which
 *   moves with `FACIAL_C_Tongue4`, weighs `tongueTip`; `FACIAL_C_TeethLower`
 *   weighs `jaw`. `FACIAL_C_Tongue3` weighs nothing. ESTIMATE: the product
 *   of the two means stands in for their joint distribution.
 * - `motions`: each control's joint rows at 1, as the helper's clinical
 *   angles (RigLogic's `rx`, `ry` and `rz` about the joint's local X, Y and Z
 *   compose as `Rz Ry Rx`, the engine's twist, abduction, flexion about the
 *   helper's axes) and the slide in the parent's frame. `tongueBendUp/Down`
 *   answer `curl` and `tongueTwistLeft/Right` `roll` (Ada's `tongueRollUp`
 *   and `tongueRollLeft`); `tongueRoll`, `tongueThick` and `tongueThin` have
 *   no field. Rows under 0.01 are dropped.
 * - `tongueOut`: ARKit `TongueOut`'s pose asset in MetaHuman's ARKit mapping
 *   sets `tongueOut` 0.769, `tongueDown` 0.826 and `tongueWide` 0.628. Own: its
 *   `tongueRight` 0.07 is dropped so the bilateral tongue stays on its
 *   midline.
 *
 * Immature: one archetype at its neutral.
 *
 * Reference: Epic Games, MetaHuman DNA Calibration (8297ff1),
 * `data/dna_files/Ada.dna`, the `FACIAL_*_Tongue*` joints and
 * `CTRL_expressions.tongue*` controls; docs/sources/metahuman-face-rig.md.
 */
export const HUMAN_TONGUE_METAHUMAN: IHumanTongueMetaHuman = {
  length: 45.05,
  axis: 51.1,
  joints: [
    { helper: "tongueRoot", parent: "jaw", basis: "tip", station: 0.91898, lateral: 0, vertical: 0.10282, pitch: 30 },
    { helper: "tongueBody", parent: "tongueRoot", basis: "tip", station: 0.63372, lateral: 0, vertical: 0.19623, pitch: 0 },
    { helper: "tongueBodyDorsum", parent: "tongueBody", basis: "section", station: 0.679, lateral: 0, vertical: 0.997, pitch: 0 },
    { helper: "leftTongueBodyMargin", parent: "tongueBody", basis: "section", station: 0.577, lateral: -0.993, vertical: 0.528, pitch: 0 },
    { helper: "tongueBlade", parent: "tongueBody", basis: "tip", station: 0.37538, lateral: 0, vertical: 0.09545, pitch: -15 },
    { helper: "tongueBladeDorsum", parent: "tongueBlade", basis: "section", station: 0.355, lateral: 0, vertical: 0.99, pitch: -15 },
    { helper: "tongueBladeUnderside", parent: "tongueBlade", basis: "section", station: 0.345, lateral: 0, vertical: 0.079, pitch: -15 },
    { helper: "leftTongueBladeMargin", parent: "tongueBlade", basis: "section", station: 0.339, lateral: -0.997, vertical: 0.525, pitch: -15 },
    { helper: "tongueTip", parent: "tongueBlade", basis: "tip", station: 0.12027, lateral: 0, vertical: -0.00198, pitch: -20 },
  ],
  weights: [
    // FACIAL_C_Tongue1
    {
      joint: "tongueRoot",
      left: false,
      mean: 0.0177,
      station: [0, 0, 0, 0, 0.004, 0.017, 0.063, 0.063, 0.042, 0.065],
      phase: [0.013, 0.002, 0.008, 0.002, 0.013, 0.052, 0.001, 0.052],
    },
    // FACIAL_C_TongueUpper1
    {
      joint: "tongueRoot",
      left: false,
      mean: 0.0158,
      station: [0, 0, 0, 0, 0.002, 0.011, 0.025, 0.045, 0.074, 0.17],
      phase: [0.004, 0.02, 0.056, 0.02, 0.004, 0.001, 0, 0.001],
    },
    // FACIAL_L_TongueSide1
    {
      joint: "tongueRoot",
      left: true,
      mean: 0.034,
      station: [0, 0, 0, 0, 0.006, 0.032, 0.078, 0.135, 0.173, 0.125],
      phase: [0, 0, 0.018, 0.074, 0.104, 0.068, 0, 0],
    },
    // FACIAL_C_Tongue2
    {
      joint: "tongueBody",
      left: false,
      mean: 0.0198,
      station: [0, 0, 0.001, 0.009, 0.032, 0.052, 0.075, 0.031, 0.001, 0],
      phase: [0.009, 0, 0, 0, 0.009, 0.07, 0.012, 0.07],
    },
    // FACIAL_C_TongueUpper2
    {
      joint: "tongueBodyDorsum",
      left: false,
      mean: 0.0599,
      station: [0, 0.001, 0.012, 0.035, 0.102, 0.164, 0.123, 0.099, 0.1, 0.103],
      phase: [0.023, 0.116, 0.144, 0.116, 0.023, 0.003, 0, 0.003],
    },
    // FACIAL_L_TongueSide2
    {
      joint: "leftTongueBodyMargin",
      left: true,
      mean: 0.0535,
      station: [0, 0, 0.005, 0.028, 0.082, 0.145, 0.152, 0.109, 0.051, 0.012],
      phase: [0, 0, 0.005, 0.085, 0.212, 0.116, 0.002, 0],
    },
    // FACIAL_C_TongueUpper3
    {
      joint: "tongueBladeDorsum",
      left: false,
      mean: 0.0775,
      station: [0.014, 0.068, 0.158, 0.161, 0.173, 0.111, 0.031, 0.01, 0.003, 0.001],
      phase: [0.019, 0.123, 0.241, 0.123, 0.019, 0, 0, 0],
    },
    // FACIAL_C_TongueLower3
    {
      joint: "tongueBladeUnderside",
      left: false,
      mean: 0.0323,
      station: [0.023, 0.04, 0.053, 0.088, 0.06, 0.022, 0.003, 0, 0, 0],
      phase: [0.01, 0.001, 0, 0.001, 0.01, 0.064, 0.185, 0.064],
    },
    // FACIAL_L_TongueSide3
    {
      joint: "leftTongueBladeMargin",
      left: true,
      mean: 0.0588,
      station: [0.008, 0.039, 0.098, 0.137, 0.138, 0.098, 0.039, 0.009, 0.001, 0],
      phase: [0, 0, 0.011, 0.098, 0.2, 0.135, 0.031, 0],
    },
    // FACIAL_C_Tongue4
    {
      joint: "tongueTip",
      left: false,
      mean: 0.107,
      station: [0.277, 0.191, 0.129, 0.084, 0.029, 0.004, 0, 0, 0, 0],
      phase: [0.02, 0.062, 0.234, 0.062, 0.02, 0.085, 0.322, 0.085],
    },
    // FACIAL_L_TongueSide4
    {
      joint: "tongueTip",
      left: true,
      mean: 0.1406,
      station: [0.33, 0.296, 0.194, 0.093, 0.035, 0.007, 0, 0, 0, 0],
      phase: [0.001, 0.003, 0.105, 0.392, 0.328, 0.205, 0.084, 0.002],
    },
    // FACIAL_C_TeethLower
    {
      joint: "jaw",
      left: false,
      mean: 0.0872,
      station: [0.011, 0.031, 0.053, 0.109, 0.077, 0.059, 0.137, 0.216, 0.252, 0.297],
      phase: [0.049, 0.021, 0.034, 0.021, 0.049, 0.186, 0.245, 0.186],
    },
  ],
  motions: [
    { field: "protrusion", direction: 1, helper: "tongueRoot", values: [41.33, 0, 0, 30.31, -0.45, 0] },
    { field: "protrusion", direction: 1, helper: "tongueBody", values: [-3.78, 0, 0, -26.72, 2.02, 0] },
    { field: "protrusion", direction: 1, helper: "tongueBodyDorsum", values: [0, 0, 0, 3.31, 3.49, 0] },
    { field: "protrusion", direction: 1, helper: "leftTongueBodyMargin", values: [-6.46, 3.82, -2.76, 6.97, 5.71, 1.34] },
    { field: "protrusion", direction: 1, helper: "tongueBlade", values: [-5.24, 0, 0, 17.38, 22.59, 0] },
    { field: "protrusion", direction: 1, helper: "tongueBladeDorsum", values: [-3.12, 0, 0, -0.06, -7.41, 0] },
    { field: "protrusion", direction: 1, helper: "tongueBladeUnderside", values: [9.3, 0, 0, -4.7, 1.88, 0] },
    { field: "protrusion", direction: 1, helper: "leftTongueBladeMargin", values: [-0.88, 3.37, -1.84, -2.54, 0.3, 0.05] },
    { field: "protrusion", direction: 1, helper: "tongueTip", values: [-12.55, 0, 0, 6.26, 14.37, 0] },
    { field: "protrusion", direction: -1, helper: "tongueRoot", values: [9.37, 0, 0, -1.32, 5.36, 0] },
    { field: "protrusion", direction: -1, helper: "tongueBody", values: [6.67, 0, 0, -0.99, -5.06, 0] },
    { field: "protrusion", direction: -1, helper: "tongueBodyDorsum", values: [0.34, 0, 0, -1.88, 0.32, 0] },
    { field: "protrusion", direction: -1, helper: "leftTongueBodyMargin", values: [-5.25, -0.46, -0.29, -1.52, -0.05, -1.21] },
    { field: "protrusion", direction: -1, helper: "tongueBlade", values: [5.78, 0, 0, -7.34, -1.44, 0] },
    { field: "protrusion", direction: -1, helper: "tongueBladeDorsum", values: [2.07, 0, 0, 4.84, -1.36, 0] },
    { field: "protrusion", direction: -1, helper: "tongueBladeUnderside", values: [-5.91, 0, 0, 2.86, 4.48, 0] },
    { field: "protrusion", direction: -1, helper: "leftTongueBladeMargin", values: [-1.54, 1.99, -0.39, -1.24, 1.98, -1.56] },
    { field: "protrusion", direction: -1, helper: "tongueTip", values: [-6.87, 0, 0, 1.38, 3.61, 0] },
    { field: "height", direction: 1, helper: "tongueRoot", values: [-5.97, 0, 0, -2.19, 2.79, 0] },
    { field: "height", direction: 1, helper: "tongueBody", values: [-8.64, 0, 0, -1.84, 0.48, 0] },
    { field: "height", direction: 1, helper: "tongueBodyDorsum", values: [1.56, 0, 0, 1.91, 2.72, 0] },
    { field: "height", direction: 1, helper: "leftTongueBodyMargin", values: [-6, 1.03, 0.92, -1.24, 0.02, 1.09] },
    { field: "height", direction: 1, helper: "tongueBlade", values: [-4.65, 0, 0, -1.33, 5.29, 0] },
    { field: "height", direction: 1, helper: "tongueBladeDorsum", values: [0.93, 0, 0, 0.47, -5.07, 0] },
    { field: "height", direction: 1, helper: "tongueBladeUnderside", values: [-2.26, 0, 0, -0.54, 13.22, 0] },
    { field: "height", direction: 1, helper: "leftTongueBladeMargin", values: [-2.18, -0.48, 2.61, 0.5, 0.76, 0.76] },
    { field: "height", direction: 1, helper: "tongueTip", values: [-3.24, 0, 0, -2.05, 6.98, 0] },
    { field: "height", direction: -1, helper: "tongueRoot", values: [4.77, 0, 0, 1.38, -1.88, 0] },
    { field: "height", direction: -1, helper: "tongueBody", values: [3.79, 0, 0, -1.23, 1.9, 0] },
    { field: "height", direction: -1, helper: "tongueBodyDorsum", values: [1.47, 0, 0, 2.03, -1.74, 0] },
    { field: "height", direction: -1, helper: "leftTongueBodyMargin", values: [0.96, -0.75, 0, -0.2, -1.18, -0.18] },
    { field: "height", direction: -1, helper: "tongueBlade", values: [-0.57, 0, 0, 0.4, -0.84, 0] },
    { field: "height", direction: -1, helper: "tongueBladeDorsum", values: [-0.18, 0, 0, -0.74, -0.47, 0] },
    { field: "height", direction: -1, helper: "tongueBladeUnderside", values: [1.82, 0, 0, -1.81, -1.13, 0] },
    { field: "height", direction: -1, helper: "leftTongueBladeMargin", values: [-0.48, -0.38, 0.21, -0.51, 2.1, 0.22] },
    { field: "height", direction: -1, helper: "tongueTip", values: [-1.26, 0, 0, -2.33, 0.97, 0] },
    { field: "lateral", direction: 1, helper: "tongueRoot", values: [0.57, 0, 0.69, 0.8, -0.69, 0.88] },
    { field: "lateral", direction: 1, helper: "tongueBody", values: [2.54, 7.5, -3.74, -1.76, 2.21, -6.62] },
    { field: "lateral", direction: 1, helper: "tongueBodyDorsum", values: [0.78, 4.05, -2.4, 0.63, -0.56, -0.57] },
    { field: "lateral", direction: 1, helper: "leftTongueBodyMargin", values: [-7.04, 3.04, -9.11, 0.5, 1.32, 2.56] },
    { field: "lateral", direction: 1, helper: "tongueBlade", values: [-0.42, 15.77, -14.28, 1.68, 1.98, 0.25] },
    { field: "lateral", direction: 1, helper: "tongueBladeDorsum", values: [-4.59, 8.78, -5.05, 0.16, 0.88, -1.09] },
    { field: "lateral", direction: 1, helper: "tongueBladeUnderside", values: [-2.26, 0.67, 1.76, 6.07, -4.29, 3.26] },
    { field: "lateral", direction: 1, helper: "leftTongueBladeMargin", values: [-2.85, -0.73, -11.48, 0.63, 1.59, -0.98] },
    { field: "lateral", direction: 1, helper: "tongueTip", values: [-0.28, 23.01, -12.86, -4.42, 3.68, -6.88] },
    { field: "lateral", direction: -1, helper: "tongueRoot", values: [0.57, 0, -0.69, 0.8, -0.69, -0.88] },
    { field: "lateral", direction: -1, helper: "tongueBody", values: [2.54, -7.5, 3.74, -1.76, 2.21, 6.62] },
    { field: "lateral", direction: -1, helper: "tongueBodyDorsum", values: [0.78, -4.05, 2.4, 0.63, -0.56, 0.57] },
    { field: "lateral", direction: -1, helper: "leftTongueBodyMargin", values: [3.01, -2.12, 2.38, 1.22, -2.69, -2.11] },
    { field: "lateral", direction: -1, helper: "tongueBlade", values: [-0.42, -15.77, 14.28, 1.68, 1.98, -0.25] },
    { field: "lateral", direction: -1, helper: "tongueBladeDorsum", values: [-4.59, -8.78, 5.05, 0.16, 0.88, 1.09] },
    { field: "lateral", direction: -1, helper: "tongueBladeUnderside", values: [-2.26, -0.67, -1.76, 6.07, -4.29, -3.26] },
    { field: "lateral", direction: -1, helper: "leftTongueBladeMargin", values: [3.89, 1.29, -3.01, -4.87, -2.78, 0.74] },
    { field: "lateral", direction: -1, helper: "tongueTip", values: [-0.28, -23.01, 12.86, -4.42, 3.68, 6.88] },
    { field: "tipElevation", direction: 1, helper: "tongueRoot", values: [1.03, 0, 0, 1.28, -0.72, 0] },
    { field: "tipElevation", direction: 1, helper: "tongueBody", values: [-2.31, 0, 0, -1.74, 3.55, 0] },
    { field: "tipElevation", direction: 1, helper: "tongueBodyDorsum", values: [-0.9, 0, 0, 2.34, -0.96, 0] },
    { field: "tipElevation", direction: 1, helper: "leftTongueBodyMargin", values: [0, 0.17, -0.26, 2.11, -0.88, -0.26] },
    { field: "tipElevation", direction: 1, helper: "tongueBlade", values: [-13.06, 0, 0, 3.7, -0.33, 0] },
    { field: "tipElevation", direction: 1, helper: "tongueBladeDorsum", values: [1.4, 0, 0, -0.06, 0.9, 0] },
    { field: "tipElevation", direction: 1, helper: "tongueBladeUnderside", values: [-1.56, 0, 0, -9.16, -0.12, 0] },
    { field: "tipElevation", direction: 1, helper: "leftTongueBladeMargin", values: [5.54, 0, 1.26, -3.93, -0.06, 0.49] },
    { field: "tipElevation", direction: 1, helper: "tongueTip", values: [-24.06, 0, 0, -3.64, 1.8, 0] },
    { field: "tipElevation", direction: -1, helper: "tongueRoot", values: [-1.46, 0, 0, 0.94, 1.52, 0] },
    { field: "tipElevation", direction: -1, helper: "tongueBody", values: [1.68, 0, 0, -3.83, -2.34, 0] },
    { field: "tipElevation", direction: -1, helper: "tongueBodyDorsum", values: [1.4, 0, 0, 2.04, 1.42, 0] },
    { field: "tipElevation", direction: -1, helper: "leftTongueBodyMargin", values: [0.17, -0.81, -0.38, 1.9, 3.08, 0.4] },
    { field: "tipElevation", direction: -1, helper: "tongueBlade", values: [3.73, 0, 0, 2.42, 4.13, 0] },
    { field: "tipElevation", direction: -1, helper: "tongueBladeDorsum", values: [-2.05, 0, 0, -3.01, -1.78, 0] },
    { field: "tipElevation", direction: -1, helper: "tongueBladeUnderside", values: [-3.97, 0, 0, 7.17, 2.32, 0] },
    { field: "tipElevation", direction: -1, helper: "leftTongueBladeMargin", values: [-4.12, 0, -1.05, -0.88, -3.89, -0.83] },
    { field: "tipElevation", direction: -1, helper: "tongueTip", values: [26.45, 0, 0, -2.89, -6.15, 0] },
    { field: "tipLateral", direction: 1, helper: "tongueRoot", values: [0.61, -0.26, -0.49, 0.62, 0.27, -0.78] },
    { field: "tipLateral", direction: 1, helper: "tongueBody", values: [-0.35, -2.05, 1.17, -1.45, 0.26, 1.8] },
    { field: "tipLateral", direction: 1, helper: "tongueBodyDorsum", values: [0, -3.55, -1.03, 0.02, 1.08, -1.72] },
    { field: "tipLateral", direction: 1, helper: "leftTongueBodyMargin", values: [-0.36, 1.73, -0.29, 1.02, 0.35, -1.47] },
    { field: "tipLateral", direction: 1, helper: "tongueBlade", values: [-1.75, 13.57, -4.84, 0.84, 0.77, -5.69] },
    { field: "tipLateral", direction: 1, helper: "tongueBladeDorsum", values: [-1.51, 0.75, 0.42, 0.47, -1.02, 1.16] },
    { field: "tipLateral", direction: 1, helper: "tongueBladeUnderside", values: [-1.05, 2.74, -2.44, 1.57, 1.21, 0.79] },
    { field: "tipLateral", direction: 1, helper: "leftTongueBladeMargin", values: [1.56, -2.19, 1.5, 1.18, 0.21, 1.19] },
    { field: "tipLateral", direction: 1, helper: "tongueTip", values: [1.4, 22.56, -13.64, -1.86, 0.06, -3.92] },
    { field: "tipLateral", direction: -1, helper: "tongueRoot", values: [0.61, 0.26, 0.49, 0.62, 0.27, 0.78] },
    { field: "tipLateral", direction: -1, helper: "tongueBody", values: [-0.35, 2.05, -1.17, -1.45, 0.26, -1.8] },
    { field: "tipLateral", direction: -1, helper: "tongueBodyDorsum", values: [0, 3.55, 1.03, 0.02, 1.08, 1.72] },
    { field: "tipLateral", direction: -1, helper: "leftTongueBodyMargin", values: [0, 0.43, 0.07, 1.24, 1.5, 1.19] },
    { field: "tipLateral", direction: -1, helper: "tongueBlade", values: [-1.75, -13.57, 4.84, 0.84, 0.77, 5.69] },
    { field: "tipLateral", direction: -1, helper: "tongueBladeDorsum", values: [-1.51, -0.75, -0.42, 0.47, -1.02, -1.16] },
    { field: "tipLateral", direction: -1, helper: "tongueBladeUnderside", values: [-1.05, -2.74, 2.44, 1.57, 1.21, -0.79] },
    { field: "tipLateral", direction: -1, helper: "leftTongueBladeMargin", values: [-4.5, 0.65, -2.9, -5, -2.66, -0.99] },
    { field: "tipLateral", direction: -1, helper: "tongueTip", values: [1.4, -22.56, 13.64, -1.86, 0.06, 3.92] },
    { field: "curl", direction: 1, helper: "tongueRoot", values: [-3.29, 0, 0, 1.02, -0.41, 0] },
    { field: "curl", direction: 1, helper: "tongueBody", values: [-10.51, 0, 0, -1.84, 5.14, 0] },
    { field: "curl", direction: 1, helper: "tongueBodyDorsum", values: [0.7, 0, 0, 2.54, -1.52, 0] },
    { field: "curl", direction: 1, helper: "leftTongueBodyMargin", values: [-3.45, 0.6, -0.17, 1.75, -1.46, 0.29] },
    { field: "curl", direction: 1, helper: "tongueBlade", values: [-18.24, 0, 0, -0.67, 1.3, 0] },
    { field: "curl", direction: 1, helper: "tongueBladeDorsum", values: [1.85, 0, 0, 3.22, -4.5, 0] },
    { field: "curl", direction: 1, helper: "tongueBladeUnderside", values: [-6.66, 0, 0, 6.91, 12.62, 0] },
    { field: "curl", direction: 1, helper: "leftTongueBladeMargin", values: [2.97, 0, 0.85, -4.82, 3.4, 0.16] },
    { field: "curl", direction: 1, helper: "tongueTip", values: [-24.04, 0, 0, -3.22, 6.06, 0] },
    { field: "curl", direction: -1, helper: "tongueRoot", values: [1.72, 0, 0, 0.77, -0.79, 0] },
    { field: "curl", direction: -1, helper: "tongueBody", values: [3.51, 0, 0, 0.29, 3.71, 0] },
    { field: "curl", direction: -1, helper: "tongueBodyDorsum", values: [0.67, 0, 0, -0.44, 0.32, 0] },
    { field: "curl", direction: -1, helper: "leftTongueBodyMargin", values: [0.9, -1.83, -0.87, 1.32, -0.08, 1] },
    { field: "curl", direction: -1, helper: "tongueBlade", values: [10.81, 0, 0, 2.14, 4.89, 0] },
    { field: "curl", direction: -1, helper: "tongueBladeDorsum", values: [-0.51, 0, 0, 0.53, -5.63, 0] },
    { field: "curl", direction: -1, helper: "tongueBladeUnderside", values: [-5.52, 0, 0, 6.28, 0.76, 0] },
    { field: "curl", direction: -1, helper: "leftTongueBladeMargin", values: [0, 0, 1.39, -1.11, 0.16, 0.11] },
    { field: "curl", direction: -1, helper: "tongueTip", values: [18.85, 0, 0, 0.76, -5.14, 0] },
    { field: "roll", direction: 1, helper: "tongueRoot", values: [-3.85, -0.18, -0.5, -0.87, 1.73, -0.72] },
    { field: "roll", direction: 1, helper: "tongueBody", values: [5.81, -9.31, -14.89, -0.32, -0.57, 1.22] },
    { field: "roll", direction: 1, helper: "tongueBodyDorsum", values: [-0.37, 0.33, -1.64, -1.46, 1.58, 1.3] },
    { field: "roll", direction: 1, helper: "leftTongueBodyMargin", values: [0.67, 2.09, -0.91, -1.85, 1.06, -0.37] },
    { field: "roll", direction: 1, helper: "tongueBlade", values: [13.6, -24.96, -33.42, -1.1, 1.43, -3.67] },
    { field: "roll", direction: 1, helper: "tongueBladeDorsum", values: [1.23, 0.57, 1.42, 0.47, -2.45, 1.21] },
    { field: "roll", direction: 1, helper: "tongueBladeUnderside", values: [0, -5.59, -5.4, -9.45, 10.67, -0.73] },
    { field: "roll", direction: 1, helper: "leftTongueBladeMargin", values: [-3.01, -1.22, 4.58, 3.43, -2.06, 0.58] },
    { field: "roll", direction: 1, helper: "tongueTip", values: [9.36, -10.01, -24.9, -2.18, 3.51, -5.7] },
    { field: "roll", direction: -1, helper: "tongueRoot", values: [-3.85, 0.18, 0.5, -0.87, 1.73, 0.72] },
    { field: "roll", direction: -1, helper: "tongueBody", values: [5.81, 9.31, 14.89, -0.32, -0.57, -1.22] },
    { field: "roll", direction: -1, helper: "tongueBodyDorsum", values: [-0.37, -0.33, 1.64, -1.46, 1.58, -1.3] },
    { field: "roll", direction: -1, helper: "leftTongueBodyMargin", values: [0, 4.73, -11.16, 2.56, -0.66, 5.68] },
    { field: "roll", direction: -1, helper: "tongueBlade", values: [13.6, 24.96, 33.42, -1.1, 1.43, 3.67] },
    { field: "roll", direction: -1, helper: "tongueBladeDorsum", values: [1.23, -0.57, -1.42, 0.47, -2.45, -1.21] },
    { field: "roll", direction: -1, helper: "tongueBladeUnderside", values: [0, 5.59, 5.4, -9.45, 10.67, 0.73] },
    { field: "roll", direction: -1, helper: "leftTongueBladeMargin", values: [4.06, -3.48, -10.43, 0.55, 0.19, 2.49] },
    { field: "roll", direction: -1, helper: "tongueTip", values: [9.36, 10.01, 24.9, -2.18, 3.51, 5.7] },
    { field: "width", direction: 1, helper: "tongueRoot", values: [5.02, 0, 0, 3.88, -8.09, 0] },
    { field: "width", direction: 1, helper: "tongueBody", values: [4.79, 0, 0, -0.22, 6.84, 0] },
    { field: "width", direction: 1, helper: "tongueBodyDorsum", values: [-2.39, 0, 0, 0.17, -5.69, 0] },
    { field: "width", direction: 1, helper: "leftTongueBodyMargin", values: [3.82, -1.37, 0, 0.93, 1.8, -6.46] },
    { field: "width", direction: 1, helper: "tongueBlade", values: [-1.38, 0, 0, 1.11, 0.08, 0] },
    { field: "width", direction: 1, helper: "tongueBladeDorsum", values: [3.32, 0, 0, 1.46, -4.59, 0] },
    { field: "width", direction: 1, helper: "tongueBladeUnderside", values: [-0.52, 0, 0, -3.77, 11.84, 0] },
    { field: "width", direction: 1, helper: "leftTongueBladeMargin", values: [0.84, 1.46, 0.77, -1.56, 2.32, -9.58] },
    { field: "width", direction: 1, helper: "tongueTip", values: [-4.45, 0, 0, -2.48, 4.95, 0] },
    { field: "width", direction: -1, helper: "tongueRoot", values: [-0.67, 0, 0, -0.63, 0.77, 0] },
    { field: "width", direction: -1, helper: "tongueBody", values: [0, 0, 0, 1.36, 2.06, 0] },
    { field: "width", direction: -1, helper: "tongueBodyDorsum", values: [2.27, 0, 0, -1.62, 1.94, 0] },
    { field: "width", direction: -1, helper: "leftTongueBodyMargin", values: [-1.95, 2.81, -4.85, 0.52, -2.9, 4.85] },
    { field: "width", direction: -1, helper: "tongueBlade", values: [2.82, 0, 0, 1.74, -1.9, 0] },
    { field: "width", direction: -1, helper: "tongueBladeDorsum", values: [-6.76, 0, 0, 0.5, 2.76, 0] },
    { field: "width", direction: -1, helper: "tongueBladeUnderside", values: [0.48, 0, 0, 2.57, -7.71, 0] },
    { field: "width", direction: -1, helper: "leftTongueBladeMargin", values: [0.26, -2.09, -4.5, -0.59, -0.85, 5.37] },
    { field: "width", direction: -1, helper: "tongueTip", values: [6.25, 0, 0, -0.42, -0.16, 0] },
    { field: "press", direction: 1, helper: "tongueRoot", values: [-3.41, 0, 0, -3.79, 6.18, 0] },
    { field: "press", direction: 1, helper: "tongueBody", values: [0.87, 0, 0, 0.56, 3.14, 0] },
    { field: "press", direction: 1, helper: "tongueBodyDorsum", values: [1.44, 0, 0, -0.24, 0.46, 0] },
    { field: "press", direction: 1, helper: "leftTongueBodyMargin", values: [-2.04, 0.57, -2.51, 1.4, -1.04, -0.69] },
    { field: "press", direction: 1, helper: "tongueBlade", values: [3.84, 0, 0, -0.33, 2.27, 0] },
    { field: "press", direction: 1, helper: "tongueBladeDorsum", values: [0, 0, 0, 0.97, -0.14, 0] },
    { field: "press", direction: 1, helper: "tongueBladeUnderside", values: [2.14, 0, 0, -6.38, 9.8, 0] },
    { field: "press", direction: 1, helper: "leftTongueBladeMargin", values: [-1.76, 0.99, -2.45, -0.05, -0.33, -0.2] },
    { field: "press", direction: 1, helper: "tongueTip", values: [10, 0, 0, -1.34, 4, 0] },
  ],
  tongueOut: { protrusion: 0.769, height: -0.826, width: 0.628 },
};
