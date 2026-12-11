import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineEnvelope,
  AutoMovieEngineLoftChain,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanEventJoinRing,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_EVENT_JOIN_RING_RING } from "./HUMAN_EVENT_JOIN_RING_RING";
import { HUMAN_EVENT_JOIN_RING_TAPER } from "./HUMAN_EVENT_JOIN_RING_TAPER";

/**
 * The parent's ring at an event and the weight of its phases on the child's
 * arcs.
 */
export function humanEventJoinRingParentRing(
  parent: IAutoMovieLoftChain,
  direction: "down" | "up",
  arcs: IAutoMovieHumanEventJoinRing.ParentRingArcs,
): IAutoMovieHumanEventJoinRing.IRing {
  const last: number = parent.layers.length - 1;
  const sp: number =
    direction === "down" ? parent.layers[0]!.y : parent.layers[last]!.y;
  const ring: AutoMovieVector3Tuple[] = humanCalibratedValue(AutoMovieEngineLoftChain.ring(
    parent,
    sp,
    Array.from(
      { length: HUMAN_EVENT_JOIN_RING_RING },
      (_: unknown, i: number): number => (2 * Math.PI * i) / HUMAN_EVENT_JOIN_RING_RING,
    ),
  ));
  const length: number[] = [0];
  for (let i: number = 1; i <= HUMAN_EVENT_JOIN_RING_RING; i++)
    length.push(
      length[i - 1]! +
        AutoMovieEngineSolidVector.norm(
          AutoMovieEngineSolidVector.sub(ring[i % HUMAN_EVENT_JOIN_RING_RING]!, ring[i - 1]!),
        ),
    );
  function at(t: number): number {
    const u: number = ((((t / (2 * Math.PI)) % 1) + 1) % 1) * HUMAN_EVENT_JOIN_RING_RING;
    const i: number = Math.floor(u);
    return length[i]! + (u - i) * (length[i + 1]! - length[i]!);
  }
  const perimeter: number = length[HUMAN_EVENT_JOIN_RING_RING]!;
  const smooth = AutoMovieEngineEnvelope.prepareSmooth();
  const whole: boolean = arcs.some(
    ([a, b]: [number, number]): boolean => b - a >= 2 * Math.PI - 1e-9,
  );
  function weight(t: number): number {
    if (whole) return 1;
    let best: number = 0;
    for (const [a, b] of arcs) {
      const la: number = at(a);
      const span: number = (at(b) - la + perimeter) % perimeter;
      const offset: number = (at(t) - la + perimeter) % perimeter;
      if (offset > span) continue;
      const edge: number = Math.min(offset, span - offset);
      best = Math.max(best, smooth(edge / HUMAN_EVENT_JOIN_RING_TAPER));
    }
    return best;
  }
  return { sp, points: ring, length, weight };
}
