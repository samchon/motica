import { humanEyeGlobeDimensions } from "../head/eye-globe/humanEyeGlobeDimensions";
import type { IHumanLidLaw } from "./IHumanLidLaw";

/**
 * How the left eye's lids turn about the globe centre under the lid channels
 * and follow the eye, on the clinical axes of the eye (flexion about -Z, down
 * and closing for the upper lid; abduction about +X; twist about +Y, toward
 * the model's left).
 *
 * Source: Epic Games, MetaHuman DNA Calibration (8297ff1), the rotations and
 * translations of `FACIAL_L_EyelidUpperA`, `FACIAL_L_EyelidLowerA`,
 * `FACIAL_R_EyelidUpperA` and `FACIAL_R_EyelidLowerA` relative to their rest
 * at `CTRL_L_eye_blink` (`eyeBlink*`), `CTRL_L_eye_eyelidU` up (`eyeWiden*`)
 * and `CTRL_L_eye_squintInner` (`eyeSquintInner*`) at one, decomposed on these
 * axes; the decomposition reproduces each rotation within 1e-15 and halves at
 * the control's half, so each row is linear in its channel. The rows average
 * the left lids with the mirrored right ones, which agree within 1.1 degrees.
 * The follow shares divide each lid's angle at `eyeLookDownL`, `eyeLookUpL`,
 * `eyeLookLeftL` and `eyeLookRightL` at one by the left eye's angle on the
 * source axis there (`HUMAN_EYE_TURN`), per sign of the eye's angle. The
 * slides were read on the left lids, MetaHuman's centimetres taken to
 * millimetres; a slide below 0.01 mm reads zero.
 */
export const HUMAN_LID_LAW: IHumanLidLaw = {
  // The blink's closing sum, upper flexion less lower: MetaHuman's margins
  // meet over the pupil at it, both 5.31 mm below the pupil centre.
  contact: 39.515 + 3.105,
  // ESTIMATE: MetaHuman's globe taken as the population globe the eye is
  // built from (`humanEyeGlobeDimensions`, twice its radial semi-axis).
  globe: 2 * humanEyeGlobeDimensions.radial,
  channels: {
    blink: {
      upper: {
        flexion: 39.515,
        abduction: -7.505,
        twist: -7.97,
        slide: { x: -0.411, y: -0.091, z: 0.014 },
      },
      lower: { flexion: -3.105, abduction: -3.525, twist: -8.46, slide: null },
    },
    wide: {
      upper: { flexion: -15.8, abduction: 2.135, twist: -0.2, slide: null },
      lower: { flexion: 1.255, abduction: 0.53, twist: 0.715, slide: null },
    },
    squint: {
      upper: { flexion: 4.425, abduction: 1.065, twist: -0.975, slide: null },
      lower: {
        flexion: -15.225,
        abduction: 0.035,
        twist: -6.61,
        slide: { x: 0.316, y: -0.044, z: 0.023 },
      },
    },
  },
  follow: {
    upper: [
      { from: "flexion", to: "flexion", positive: 0.977, negative: 0.731 },
      { from: "flexion", to: "abduction", positive: -0.225, negative: -0.107 },
      { from: "flexion", to: "twist", positive: 0.001, negative: -0.068 },
      { from: "twist", to: "flexion", positive: -0.018, negative: 0.05 },
      { from: "twist", to: "abduction", positive: 0.084, negative: 0.081 },
      { from: "twist", to: "twist", positive: 0.166, negative: 0.168 },
    ],
    lower: [
      { from: "flexion", to: "flexion", positive: 0.578, negative: 0.329 },
      { from: "flexion", to: "abduction", positive: -0.156, negative: -0.083 },
      { from: "flexion", to: "twist", positive: 0.045, negative: -0.024 },
      { from: "twist", to: "flexion", positive: 0.034, negative: -0.003 },
      { from: "twist", to: "abduction", positive: -0.025, negative: -0.03 },
      { from: "twist", to: "twist", positive: 0.124, negative: 0.1125 },
    ],
  },
};
