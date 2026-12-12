import type {
  IAutoMovieFamily,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionConnect,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type { Layer } from "./Layer";
import { bounds } from "./bounds";
import { capture } from "./capture";
import { connect } from "./connect";

/**
 * Connect every layer span touching a section source by an explicit law.
 *
 * Returns the original chain when no span changes.
 */
export function finish(
  chain: IAutoMovieLoftChain,
): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
  let spans: IAutoMovieLoftSectionConnect.ISpan[] =
    chain.sectionSpans?.slice() ?? [];
  let changed: boolean = false;
  for (let index: number = 0; index + 1 < chain.layers.length; index++) {
    const a: Layer = chain.layers[index]!;
    const b: Layer = chain.layers[index + 1]!;
    if (a.sectionSource === undefined && b.sectionSource === undefined)
      continue;
    const first: IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null> = capture(chain, a.y);
    if (!first.success) return first;
    const last: IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null> = capture(chain, b.y);
    if (!last.success) return last;
    const law: IAutoMovieResult<IAutoMovieLoftSectionConnect.ISpan, IAutoMovieGeometryError, null> = connect(
      first.value,
      a,
      last.value,
      b,
    );
    if (!law.success) return law;
    const next: IAutoMovieLoftSectionConnect.ISpan[] = [];
    for (const old of spans) {
      const [low, high]: readonly [number, number] = bounds(old);
      if (low === a.y && high === b.y) continue;
      if (low < b.y && high > a.y)
        return refuseGeometry(
          "surface",
          "A changed native boundary overlaps an existing composed span without re-expression.",
          { path: "$input.sectionSpans", value: [low, high] },
        );
      next.push(old);
    }
    next.push(law.value);
    spans = next;
    changed = true;
  }
  return { success: true, value: changed ? { ...chain, sectionSpans: spans } : chain };
}
