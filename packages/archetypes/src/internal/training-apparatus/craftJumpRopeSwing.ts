import { AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeJumpRope } from "../../gym/AutoMovieArchetypeJumpRope";
import { JUMP_ROPE_CORD } from "./JUMP_ROPE_CORD";

/** Build the straight legs and semicircular crown of a cut cord on the common handle axis. */
export function craftJumpRopeSwing(
  builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeJumpRope.Affordance, AutoMovieArchetypeJumpRope.Dimension>,
  half: number,
  reach: number,
): void {
  const r: number = JUMP_ROPE_CORD / 2;
  const leg: number = reach - half;
  // An inscribed circular chord's sagitta is r (1 − cos(half its angle)).
  // Use an even count to keep the crown site on the actual central vertex.
  const limit: number = Math.min(r, AutoMovieEngineFilmTolerance.REFINEMENT);
  const count: number = 2 * Math.ceil(Math.PI / (4 * Math.acos(1 - Math.min(1, limit / half))));
  const parts: string[] = [];
  function cord(id: string, a: IAutoMovieVector3, b: IAutoMovieVector3): void {
    builder.rod(id, r, a, b, { color: "#d4a017" });
    parts.push(id);
  }
  if (leg > 0)
    for (const sign of [-1, 1])
      cord(`cordLeg${sign}`,
        AutoMovieEngineVector3.create(sign * half, 0, 0),
        AutoMovieEngineVector3.create(sign * half, leg, 0));
  function at(index: number): IAutoMovieVector3 {
    const angle: number = Math.PI * index / count;
    return AutoMovieEngineVector3.create(half * Math.cos(angle), leg + half * Math.sin(angle), 0);
  }
  let from: IAutoMovieVector3 = at(0);
  for (let i: number = 1; i <= count; ++i) {
    const to: IAutoMovieVector3 = at(i);
    cord(`cordArc${i}`, from, to);
    from = to;
  }
  builder.affordance({
    id: "ropeTurn", kind: "crank",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null, radius: reach, parts,
  });
  builder.affordance({
    id: "cordTop", kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(AutoMovieEngineVector3.create(0, reach + r, 0)),
    extent: null, rides: "ropeTurn",
  });
}
