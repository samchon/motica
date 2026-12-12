import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";

/**
 * The cameras of the face's expression matrix (#5089), each aimed at the head:
 * the front, each side, and 35 degrees below and above the front, where the
 * chin's underside and the lids' and brows' tops read.
 */
export const HUMAN_CAPTURE_EXPRESSION_VIEWS: readonly IHumanCaptureBodyView[] =
  [
    { name: "front", direction: [0, 0, 1], up: [0, 1, 0] },
    { name: "right", direction: [-1, 0, 0], up: [0, 1, 0] },
    { name: "left", direction: [1, 0, 0], up: [0, 1, 0] },
    {
      name: "below",
      direction: [
        0,
        -Math.sin((35 * Math.PI) / 180),
        Math.cos((35 * Math.PI) / 180),
      ],
      up: [0, 1, 0],
    },
    {
      name: "above",
      direction: [
        0,
        Math.sin((35 * Math.PI) / 180),
        Math.cos((35 * Math.PI) / 180),
      ],
      up: [0, 1, 0],
    },
  ];
