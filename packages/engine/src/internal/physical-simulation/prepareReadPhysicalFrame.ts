import type {
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalSegmentState,
} from "@automovie/interface";

import type { IAutoMovieEnginePhysicalBinding } from "../../physics/IAutoMovieEnginePhysicalBinding";
import { readPhysicalFrame } from "./readPhysicalFrame";

/**
 * Prepare a bound world's frames, each a copy of the display state at its second
 * without retaining solver bodies or changing solver order.
 */
export function prepareReadPhysicalFrame(
  bound: IAutoMovieEnginePhysicalBinding,
  settled?: IAutoMovieEnginePhysicalBinding["settled"],
): (t: number) => IAutoMoviePhysicalFrame {
  return (t: number): IAutoMoviePhysicalFrame => {
    const bodies: Map<string, IAutoMoviePhysicalFrame["bodies"][string]> = new Map();
    for (const [at, segments] of bound.segments.entries()) {
      const bones: readonly string[] = bound.bones[at]!;
      const held = settled?.[at];
      const states: Map<string, IAutoMoviePhysicalSegmentState> = new Map();
      for (const [segment, rigid] of segments.entries()) {
        const bone: string = bones[segment]!;
        const state: IAutoMoviePhysicalSegmentState =
          held !== undefined && Object.hasOwn(held, bone)
            ? structuredClone(held[bone]!)
            : readPhysicalFrame(rigid);
        states.set(bone, state);
      }
      if (held !== undefined)
        for (const [bone, state] of Object.entries(held))
          if (!states.has(bone)) states.set(bone, structuredClone(state));
      bodies.set(bound.ids[at]!, Object.fromEntries(states));
    }
    return { time: t, bodies: Object.fromEntries(bodies) };
  };
}
