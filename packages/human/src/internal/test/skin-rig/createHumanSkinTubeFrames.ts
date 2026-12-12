import type { IAutoMovieHumanSegmentFrame } from "@automovie/interface";

/**
 * Build closed-form anatomical segment frames (millimetres, `+X` forward,
 * `+Y` up, `+Z` right) for a synthetic standing Human scaled by `scale`, the
 * skeleton {@link createHumanSkinTubeMesh} lofts its tubes along.
 */
export function createHumanSkinTubeFrames(
  scale: number = 1,
): Map<string, IAutoMovieHumanSegmentFrame> {
  const frame = (
    x: number,
    y: number,
    z: number,
  ): IAutoMovieHumanSegmentFrame => ({
    origin: [x * scale, y * scale, z * scale],
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  });
  return new Map<string, IAutoMovieHumanSegmentFrame>([
    ["pelvis", frame(0, 900, 0)],
    ["thorax", frame(0, 1400, 0)],
    ["head", frame(0, 1550, 0)],
    ["eye", frame(80, 1580, 32)],
    ["humerus", frame(0, 1340, 150)],
    ["forearm", frame(0, 1100, 290)],
    ["hand", frame(120, 960, 410)],
    ["thumb.metacarpal", frame(145, 950, 405)],
    ["thumb.proximal", frame(175, 935, 405)],
    ["thumb.distal", frame(195, 920, 405)],
    ["index.proximal", frame(185, 925, 440)],
    ["index.middle", frame(210, 895, 448)],
    ["index.distal", frame(225, 875, 450)],
    ["middle.proximal", frame(170, 920, 452)],
    ["middle.middle", frame(195, 885, 460)],
    ["middle.distal", frame(210, 862, 462)],
    ["ring.proximal", frame(155, 912, 450)],
    ["ring.middle", frame(172, 880, 458)],
    ["ring.distal", frame(185, 855, 460)],
    ["pinky.proximal", frame(142, 902, 444)],
    ["pinky.middle", frame(152, 878, 450)],
    ["pinky.distal", frame(160, 860, 452)],
    ["femur", frame(0, 900, 95)],
    ["tibia", frame(0, 470, 110)],
    ["foot", frame(0, 75, 125)],
    ["bigtoe.proximal", frame(140, 20, 125)],
    ["bigtoe.distal", frame(170, 16, 132)],
    ["indextoe.proximal", frame(135, 20, 148)],
    ["indextoe.distal", frame(162, 16, 155)],
    ["middletoe.proximal", frame(130, 20, 164)],
    ["middletoe.distal", frame(152, 14, 170)],
    ["ringtoe.proximal", frame(122, 18, 177)],
    ["ringtoe.distal", frame(142, 14, 184)],
    ["littletoe.proximal", frame(112, 15, 190)],
    ["littletoe.distal", frame(128, 12, 194)],
  ]);
}

