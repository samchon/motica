import type { IHumanJawMetaHuman } from "./IHumanJawMetaHuman";

/**
 * MetaHuman's jaw at rest and under its ARKit jaw channels at weight 1.
 *
 * Places are `[x, y]` millimetres from the midpoint of the eyes' globe centres
 * (`FACIAL_L_Eye`, `FACIAL_R_Eye`) in the midsagittal plane of the AutoMovie
 * frame (+X forward, +Y up, +Z the person's right): the lower central
 * incisors' edge (`pt_tooth_lower` on `teeth_lod0_mesh`) and `FACIAL_C_Jaw`.
 * A channel turns `FACIAL_C_Jaw` by `degrees` about the unit `axis` in that
 * frame and slides its origin by `slide` millimetres. `jawRight` mirrors
 * `jawLeft`; ARKit's `jawForward` sets `CTRL_expressions.jawFwd` to 0.999,
 * taken as 1.
 *
 * Basis: Measured. Local RigLogic 4 evaluation of the MetaHuman archetype face
 * rig, Unreal Engine 5.8 `MetaHumanCoreTechLib/Content/ArchetypeDNA/SKM_Face.dna`,
 * with the raw `CTRL_expressions.jawOpen`, `jawLeft` and `jawFwd` controls at
 * 1 as `MetaHumanCharacter/Content/Face/ARKit/PA_MetaHuman_ARKit_Mapping`
 * sets them; read under Epic's licence, and no rig data is kept. `jawOpen`'s
 * rotation is the flexion part of its world rotation, 22.233 degrees about
 * `(0.0175, -0.0334, -0.9993)`, and its slide drops the rig's 0.561 mm to the
 * person's left: the archetype's two sides differ there, and the Human's are
 * mirror images.
 *
 * Logic parameterized: MPFB2's `jaw` bone, one hinge under `head`
 * (`rig.default.json` at d9648f3, CC0), turning the mandible about the centre
 * of rotation of an opening below the condyle, as `faceunits01`'s `jawOpen`
 * turns HM08's lower teeth (CC0) and Mehl et al. 2025 measure; and the
 * `jawForward`, `jawLeft` and `jawRight` slides `faceunits01` gives the lower
 * teeth. These values set that hinge's centre, turns and slides
 * (docs/sources/metahuman-face-rig.md).
 *
 * Immature: one rig, the archetype every MetaHuman's controls drive.
 */
export const HUMAN_JAW_METAHUMAN: IHumanJawMetaHuman = {
  incisor: [17.333, -67.358],
  joint: [-56.627, -42.946],
  channels: [
    {
      channel: "jawOpen",
      axis: [0, 0, -1],
      degrees: 22.218,
      slide: [4.019, -2.73, 0],
    },
    {
      channel: "jawLeft",
      axis: [0.6144, 0.7587, -0.2165],
      degrees: 9.219,
      slide: [4.321, 0, 0],
    },
    {
      channel: "jawRight",
      axis: [-0.6144, -0.7587, -0.2165],
      degrees: 9.219,
      slide: [4.321, 0, 0],
    },
    {
      channel: "jawForward",
      axis: [1, 0, 0],
      degrees: 0,
      slide: [7.831, 0, 0],
    },
  ],
};
