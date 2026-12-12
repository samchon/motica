import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IEntityReader } from "./IEntityReader";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { ORIGIN } from "./ORIGIN";
import { prepareStillFrameTarget } from "./prepareStillFrameTarget";

/** Supply one world target, reusing its frame only if it is time independent. */
export function readWorldFrameTarget(
  at: HumanFrameAtResult,
  performer?: string,
): IEntityReader {
  function world(film: number, input?: HumanPostureAt): ReturnType<IEntityReader["at"]> {
    const frame: ReturnType<HumanFrameAtResult> = at(film, input);
    return frame.success ? { ...frame, value: { type: "world", transform: frame.value } } : frame;
  }
  if (performer !== undefined) {
    const value: ReturnType<IEntityReader["at"]> = world(0);
    if (value.success) return prepareStillFrameTarget(value.value)();
    return {
      shape: { type: "world", transform: ORIGIN },
      at: (film: number): ReturnType<IEntityReader["at"]> =>
        locateHumanFrameFailure(value, performer, film),
    };
  }
  return { shape: { type: "world", transform: ORIGIN }, at: world };
}
