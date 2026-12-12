import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { readHumanPlacementBasis } from "../frame-composition/humanPlacementBasis";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { recordHumanMotionFinding } from "../human-refusal-diagnostics/recordHumanMotionFinding";
import type { IHumanFrame } from "./IHumanFrame";
import type { HumanPerformanceFrameReader } from "./HumanPerformanceFrameReader";
import type { HumanReadRefusalAxis } from "./HumanReadRefusalAxis";
import { prepareAvailableHumanPerformanceFrame } from "./prepareAvailableHumanPerformanceFrame";
import { prepareHumanPerformanceFrameRoot } from "./prepareHumanPerformanceFrameRoot";
import { preparePlacedHumanPerformanceBones } from "./preparePlacedHumanPerformanceBones";

const CARRIER_BONES: ReadonlySet<AutoMovieHumanoidBone> = new Set([
  "hips", "spine", "chest", "upperChest", "neck", "head",
]);

/** A resolved performer and the display every demand on them reads. */
export function prepareHumanPerformancePerformer(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  axis: HumanReadRefusalAxis,
  met: number | undefined,
  own?: IAutoMovieMotionHumanPerformerReader["prepareBones"],
  notice?: (finding: IAutoMovieMotionError) => void,
): IAutoMovieMotionHumanPerformerReader {
  const { body }: IAutoMovieMotionHumanPerformer = person.performer;
  const available: ReturnType<typeof prepareAvailableHumanPerformanceFrame> = prepareAvailableHumanPerformanceFrame(
    self,
    person,
    axis,
    met,
  );
  function report(finding: IAutoMovieMotionError): void {
    if (notice !== undefined) notice(finding);
    else recordHumanMotionFinding(self, finding);
  }
  function frame(t: number, channels?: Parameters<HumanPerformanceFrameReader>[1]): IHumanFrame {
    const result: ReturnType<typeof available> = available(t, channels);
    for (const warning of result.warnings ?? []) report(warning);
    if (!result.success) for (const error of result.errors) report(error);
    return result.value;
  }
  const placedBasis: HumanPerformanceFrameReader = (t, channels) =>
    (self.resolving ? readHumanPlacementBasis(person, t) : undefined) ?? frame(t, channels);
  return {
    body,
    dominance: person.dominance,
    prepareBones:
      own ??
      ((requested?: readonly AutoMovieHumanoidBone[]) => preparePlacedHumanPerformanceBones(
        body,
        met !== undefined && requested !== undefined && requested.length !== 0 && requested.every((bone) => CARRIER_BONES.has(bone))
          ? placedBasis
          : frame,
        requested,
      )),
    root: prepareHumanPerformanceFrameRoot(frame),
    posture: (t: number): IAutoMovieMotionHumanPosture => frame(t).posture,
  };
}
