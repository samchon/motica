import type { IAutoMovieSkeleton } from "@automovie/interface";

import { HUMAN_CAPTURE_BODY_REGIONS } from "./HUMAN_CAPTURE_BODY_REGIONS";
import { HUMAN_CAPTURE_BODY_VIEWS } from "./HUMAN_CAPTURE_BODY_VIEWS";
import type { IHumanCaptureBodyFrame } from "./IHumanCaptureBodyFrame";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";
import { listHumanBodyCloseups } from "./listHumanBodyCloseups";
import { listHumanCaptureBodyEntries } from "./listHumanCaptureBodyEntries";

/**
 * List the frames of the whole-body comparison with MetaHuman (#5118), in
 * seek order, one frame per second of the subject.
 *
 * The poses are `listHumanCaptureBodyEntries`'s. `matrix` draws each
 * pose from all ten `HUMAN_CAPTURE_BODY_VIEWS`, view by view within a pose.
 * `closeups` frames each region of `HUMAN_CAPTURE_BODY_REGIONS`, region by
 * region, in every pose that moves one of its bones, from its views. Neutral
 * and oblique checks follow the original sweep so its seek times stay fixed.
 * Both sides of the comparison read the same list.
 *
 * @param skeleton The prepared skeleton whose ranges bound the sweep.
 * @param kind Which subject's frames to list.
 * @returns The frames in seek order.
 */
export function listHumanCaptureBodyFrames(
  skeleton: Pick<IAutoMovieSkeleton, "bones">,
  kind: "matrix" | "closeups",
): IHumanCaptureBodyFrame[] {
  const entries: IHumanCapturePoseEntry[] =
    listHumanCaptureBodyEntries(skeleton);
  if (kind === "matrix")
    return entries.flatMap((entry: IHumanCapturePoseEntry, entryIndex: number) =>
      HUMAN_CAPTURE_BODY_VIEWS.map(
        (view: IHumanCaptureBodyView): IHumanCaptureBodyFrame => ({
          entry,
          entryIndex,
          view,
          region: null,
        }),
      ),
    );
  return listHumanBodyCloseups(entries, HUMAN_CAPTURE_BODY_REGIONS);
}
