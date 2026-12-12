import type { IAutoMovieJointPose } from "@automovie/interface";

import { HUMAN_CAPTURE_BODY_VIEWS } from "./HUMAN_CAPTURE_BODY_VIEWS";
import type { IHumanCaptureBodyFrame } from "./IHumanCaptureBodyFrame";
import type { IHumanCaptureBodyRegion } from "./IHumanCaptureBodyRegion";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";

/**
 * Select the moving poses by region, preserving the original pose indices.
 * Append neutral and oblique views after the moving sweep so existing seek
 * times remain stable. Reject unknown camera names before returning frames.
 *
 * @param entries Poses in whole-body seek order.
 * @param regions Camera groups and the bones that move each one.
 * @returns Regional views in close-up seek order.
 */
export function listHumanBodyCloseups(
  entries: readonly IHumanCapturePoseEntry[],
  regions: readonly IHumanCaptureBodyRegion[],
): IHumanCaptureBodyFrame[] {
  const neutral: IHumanCaptureBodyFrame[] = [];
  const oblique: IHumanCaptureBodyFrame[] = [];
  const frames: IHumanCaptureBodyFrame[] = regions.flatMap((region: IHumanCaptureBodyRegion): IHumanCaptureBodyFrame[] => {
    function resolve(name: string): IHumanCaptureBodyView {
      const view: IHumanCaptureBodyView | undefined =
        HUMAN_CAPTURE_BODY_VIEWS.find(
          (candidate: IHumanCaptureBodyView): boolean => candidate.name === name,
        );
      if (view === undefined)
        throw new Error(`Region ${region.name} names no view "${name}"`);
      return view;
    }
    const views: IHumanCaptureBodyView[] = region.views.map(resolve);
    // The torso hides an elbow across the chest and a knee drawn to it
    // from behind. Vertical views can run down the torso or up the shin.
    const extra: IHumanCaptureBodyView | undefined =
      region.name === "elbow" || region.name === "knee"
        ? resolve("back-right")
        : region.name === "axilla" || region.name === "foot"
          ? {
              name: region.name === "axilla" ? "below-right" : "above-right",
              direction: [-Math.SQRT1_2, region.name === "axilla" ? -Math.SQRT1_2 : Math.SQRT1_2, 0],
              up: [0, 1, 0],
            }
          : undefined;
    const sweep: IHumanCaptureBodyFrame[] = [];
    for (const [entryIndex, entry] of entries.entries()) {
      const rest: boolean = entry.joints.length === 0;
      if (!rest && !entry.joints.some((joint: IAutoMovieJointPose): boolean => region.bones.includes(joint.bone))) continue;
      for (const view of views)
        (rest ? neutral : sweep).push({ entry, entryIndex, view, region });
      if (extra !== undefined)
        oblique.push({ entry, entryIndex, view: extra, region });
    }
    return sweep;
  });
  return [...frames, ...neutral, ...oblique];
}
