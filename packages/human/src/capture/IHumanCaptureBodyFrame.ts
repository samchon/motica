import type { IHumanCaptureBodyRegion } from "./IHumanCaptureBodyRegion";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";

/**
 * One frame of `f1@body-matrix` or `f1@body-closeups`: a pose, the view it is
 * drawn from, and for a close-up the region framed.
 */
export interface IHumanCaptureBodyFrame {
  /** The pose drawn. */
  readonly entry: IHumanCapturePoseEntry;

  /** The pose's index in `listHumanCaptureBodyEntries`. */
  readonly entryIndex: number;

  /** The view it is drawn from. */
  readonly view: IHumanCaptureBodyView;

  /** The framed region; `null` frames the whole figure. */
  readonly region: IHumanCaptureBodyRegion | null;
}
