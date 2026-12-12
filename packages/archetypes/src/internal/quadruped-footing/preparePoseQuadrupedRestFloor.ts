import type {
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { equineBreathingDisplay } from "../quadruped-anatomy/equineBreathingDisplay";
import type { QuadrupedRestFloorPartFloor } from "./QuadrupedRestFloorPartFloor";
import { prepareQuadrupedRestFloor } from "./prepareQuadrupedRestFloor";
import { prepareQuadrupedFootingPartFrame } from "./prepareQuadrupedFootingPartFrame";

/** Prepare indexed floor readers. Only a declared span changes its geometry. */
export function preparePoseQuadrupedRestFloor(
  source: Pick<AutoMovieArchetype, "parts" | "convexCells"> & Partial<Pick<AutoMovieArchetype, "record">> & {
    readonly spans: readonly Pick<AutoMovieArchetypeSpan.ISpan, "id">[];
  },
  parts: readonly IAutoMovieModelPart[] = source.parts,
  display: ReturnType<typeof equineBreathingDisplay> = equineBreathingDisplay(source),
): readonly QuadrupedRestFloorPartFloor[] {
  const flexible: ReadonlySet<string> = new Set(
    source.spans.map(
      (span: Pick<AutoMovieArchetypeSpan.ISpan, "id">): string => span.id,
    ),
  );
  return parts.map((part: IAutoMovieModelPart): QuadrupedRestFloorPartFloor => {
    if (flexible.has(part.id))
      return (
        current: IAutoMovieModelPart,
        transform: IAutoMovieTransform | null,
      ): number => prepareQuadrupedRestFloor(current)(transform);
    const lowest: ReturnType<typeof prepareQuadrupedRestFloor> =
      prepareQuadrupedRestFloor(part, source.convexCells, display?.ribcage);
    const rigid: ReturnType<typeof prepareQuadrupedFootingPartFrame> =
      prepareQuadrupedFootingPartFrame(part, display);
    return (
      _current: IAutoMovieModelPart,
      transform: IAutoMovieTransform | null,
    ): number => lowest(transform === null ? null : rigid(transform));
  });
}
