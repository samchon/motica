import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBeerTap } from "../../architecture/AutoMovieArchetypeBeerTap";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { BEER_TAP_BANDS } from "./BEER_TAP_BANDS";
import { BEER_TAP_ESTIMATES as ESTIMATES } from "./BEER_TAP_ESTIMATES";
import { BEER_TAP_FAUCET as FAUCET } from "./BEER_TAP_FAUCET";
import { BEER_TAP_TOWER as TOWER } from "./BEER_TAP_TOWER";
import { BEER_TAP_UNITS } from "./BEER_TAP_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A two-faucet beer tower on a bar counter: a column on a round base under a
 * tee head, a standard faucet out of each side of the head's front.
 *
 * The counter is the `XZ` plane, the tower's base centred on the origin, the
 * faucets facing the bartender at `+Z`, spaced along `X`. Each faucet's shank
 * leaves the head's front face at the head's middle height; its spout hangs the
 * maker's drop under the shank and its lever stud rises over the spout.
 * `leftSpout` and `rightSpout` are the spouts' tips, sockets facing down, under
 * which a glass is held; `leftTap` and `rightTap` are the lever studs' tops,
 * where a tap handle screws on and a hand pulls it. The tap handle itself is
 * not built, and the levers state no travel: no source read gives a handle's
 * length or throw.
 *
 * @param params Any dimension the author fixes.
 * @param seed The seed that draws every dimension left free inside its band;
 *   absent, each takes the middle of its band.
 * @returns The tower.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createBeerTap(
  params: AutoMovieArchetypeBeerTap.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBeerTap.Affordance,
  AutoMovieArchetypeBeerTap.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBeerTap.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBeerTap.Dimension>(
      "beerTap",
      BEER_TAP_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeBeerTap.Dimension, number> =
    draw.dimensions(BEER_TAP_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBeerTap.Affordance,
    AutoMovieArchetypeBeerTap.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "beer tower",
    draw,
  });
  const chrome: string = "#c9ccd1";
  const middle: number = TOWER.height - TOWER.head / 2;
  const half: number = (TOWER.spacing + TOWER.head) / 2;
  builder.rod(
    "base",
    TOWER.base / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, ESTIMATES.plate, 0),
    {
      color: chrome,
    },
  );
  builder.rod(
    "column",
    TOWER.column / 2,
    AutoMovieEngineVector3.create(0, ESTIMATES.plate, 0),
    AutoMovieEngineVector3.create(0, middle, 0),
    {
      color: chrome,
    },
  );
  builder.rod(
    "head",
    TOWER.head / 2,
    AutoMovieEngineVector3.create(-half, middle, 0),
    AutoMovieEngineVector3.create(half, middle, 0),
    {
      color: chrome,
    },
  );
  const face: number = TOWER.head / 2;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] satisfies ["left" | "right", number][]) {
    const x: number = (sign * TOWER.spacing) / 2;
    const spout: number = face + FAUCET.spout;
    const tip: number = middle - FAUCET.drop;
    const top: number = tip + FAUCET.stud;
    builder.rod(
      `${side}-body`,
      ESTIMATES.body / 2,
      AutoMovieEngineVector3.create(x, middle, face),
      AutoMovieEngineVector3.create(x, middle, face + FAUCET.length),
      { color: chrome },
    );
    builder.rod(
      `${side}-spout`,
      ESTIMATES.body / 2,
      AutoMovieEngineVector3.create(x, tip, spout),
      AutoMovieEngineVector3.create(x, middle, spout),
      {
        color: chrome,
      },
    );
    builder.rod(
      `${side}-stud`,
      ESTIMATES.stud / 2,
      AutoMovieEngineVector3.create(x, middle, spout),
      AutoMovieEngineVector3.create(x, top, spout),
      {
        color: chrome,
      },
    );
    builder.affordance({
      id: side === "left" ? "leftSpout" : "rightSpout",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, tip, spout),
        AutoMovieEngineVector3.create(0, -1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
    });
    builder.affordance({
      id: side === "left" ? "leftTap" : "rightTap",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, top, spout),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
    });
  }
  return { success: true, value: builder.build(d.mass) };
}
