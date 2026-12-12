import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrawl,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Crawl along the entry heading for a whole number of cycles.
 */
export function floorCrawl(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrawl.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const crawling: ReturnType<typeof AutoMovieMotionHumanBase.crawl> = AutoMovieMotionHumanBase.crawl(context, context.params);
  if (crawling.value === null) return noHumanMotionValue(crawling);
  const base: typeof crawling.value = crawling.value;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"crawling">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "crawling", length: base.end, fixed: true, event: false },
      ],
    });
  if (!timing.success) return withContactWarnings({
    ...timing, errors: crawling.success ? timing.errors : [...crawling.errors, ...timing.errors],
  }, crawling);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: timing.value,
    base: crawling,
    parts: [],
    interrupts: {},
    ...(crawling.success && context.params.kind !== "inchworm" ? { decisive: "down" } : {}),
  }), timing);
}
