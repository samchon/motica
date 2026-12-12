import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import type { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { HOVER as HUMAN_TYPING_PASSAGE_HOVER } from "./HOVER";
import type { IKeyboardMaterial } from "./IKeyboardMaterial";
import type { IKeyboardStroke } from "./IKeyboardStroke";
import { TRAVEL as HUMAN_TYPING_PASSAGE_TRAVEL } from "./TRAVEL";

/** Admit the measured cover pose against the selected fingertips' paths. */
export function prepareKeyboardClearance(
  { frame, covers }: IKeyboardMaterial,
  subject: string,
  framePoint: ReturnType<typeof prepareHumanFramePoint>,
  keys: readonly IAutoMovieMotionHumanTypeText.IKeyResult[],
  home: readonly IAutoMovieVector3[],
  time: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (covers.length === 0) return { success: true, value: undefined };
  const strokes: IKeyboardStroke[] = keys.map(
    (key: IAutoMovieMotionHumanTypeText.IKeyResult): IKeyboardStroke => ({
      from: framePoint({ ...key.at, y: HUMAN_TYPING_PASSAGE_HOVER }),
      to: framePoint({ ...key.at, y: -HUMAN_TYPING_PASSAGE_TRAVEL }),
    }),
  );
  const resting: IAutoMovieVector3[] = home.map(
    (position: IAutoMovieVector3): IAutoMovieVector3 =>
      framePoint({ ...position, y: HUMAN_TYPING_PASSAGE_HOVER }),
  );
  const roundoff: number = 1e-9;
  for (const shape of covers) {
    const distance: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(frame);
    if (
      resting.some((point: IAutoMovieVector3): boolean => distance(point, point) < -roundoff) ||
      strokes.some((stroke: IKeyboardStroke): boolean => distance(stroke.from, stroke.to) < -roundoff)
    )
      return refuseHumanMotion({
        kind: "affordance",
        axis: "keyboard",
        value: subject,
        reason: `${shape.id} crosses the fingertip path over ${subject}'s keys`,
        fix: "open the cover clear of the keys before typing",
      }, time);
  }
  return { success: true, value: undefined };
}
