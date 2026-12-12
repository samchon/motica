import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";

/**
 * The ten views of the whole-body comparison with MetaHuman (#5118): front,
 * back, both sides, the four three-quarter views at 45 degrees going round
 * from the front right, above and below. The figure faces +Z with its right
 * side at -X; the view from above keeps the figure's front at the bottom of
 * the frame and the view from below at the top.
 */
export const HUMAN_CAPTURE_BODY_VIEWS: readonly IHumanCaptureBodyView[] = [
  { name: "front", direction: [0, 0, 1], up: [0, 1, 0] },
  { name: "back", direction: [0, 0, -1], up: [0, 1, 0] },
  { name: "right", direction: [-1, 0, 0], up: [0, 1, 0] },
  { name: "left", direction: [1, 0, 0], up: [0, 1, 0] },
  { name: "front-right", direction: [-Math.SQRT1_2, 0, Math.SQRT1_2], up: [0, 1, 0] },
  { name: "back-right", direction: [-Math.SQRT1_2, 0, -Math.SQRT1_2], up: [0, 1, 0] },
  { name: "back-left", direction: [Math.SQRT1_2, 0, -Math.SQRT1_2], up: [0, 1, 0] },
  { name: "front-left", direction: [Math.SQRT1_2, 0, Math.SQRT1_2], up: [0, 1, 0] },
  { name: "above", direction: [0, 1, 0], up: [0, 0, -1] },
  { name: "below", direction: [0, -1, 0], up: [0, 0, 1] },
];
