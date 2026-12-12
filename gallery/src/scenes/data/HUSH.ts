import type { IAutoMovieMotionHumanHandToFace } from "@automovie/interface";

/** The held forefinger at the lips in the gallery's quiet gestures. */
export const HUSH: IAutoMovieMotionHumanHandToFace.IParams = {
  strokeSeconds: 0,
  kind: {
    type: "row",
    row: {
      region: "mouth",
      effector: { surface: "indexTip", shape: "point" },
      kind: "hold",
      count: 1,
      hold: 1,
      tangent: "across",
      head: 0,
      at: "atFace",
    },
  },
};
