import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeHandcuffs } from "../../props/AutoMovieArchetypeHandcuffs";
import { HANDCUFFS_BANDS } from "./HANDCUFFS_BANDS";
import { HANDCUFFS_CUFF_LENGTH } from "./HANDCUFFS_CUFF_LENGTH";
import { HANDCUFFS_MODELS } from "./HANDCUFFS_MODELS";
import { HANDCUFFS_UNITS } from "./HANDCUFFS_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A pair of chain handcuffs lying flat, both cuffs closed. */
export function createHandcuffsArchetype(
  params: AutoMovieArchetypeHandcuffs.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHandcuffs.Affordance,
  AutoMovieArchetypeHandcuffs.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandcuffs.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandcuffs.Dimension>(
      "handcuffs",
      HANDCUFFS_UNITS,
      seed,
      params,
      errors,
    );
  const model: AutoMovieArchetypeDrawSession.IModelEntry<
    AutoMovieArchetypeHandcuffs.Model,
    Readonly<Record<"chain" | "mass", number>>
  > = draw.model("model", params.model, HANDCUFFS_MODELS);
  const { perimeter }: Record<"perimeter", number> =
    draw.dimensions(HANDCUFFS_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { chain, mass }: Readonly<Record<"chain" | "mass", number>> =
    model.figures;
  const bore: number = perimeter / (2 * Math.PI);
  const centreline: number = bore + CUFF.strand;
  // The lock box takes what the widest ring leaves of the cuff's length.
  const box: number =
    HANDCUFFS_CUFF_LENGTH -
    2 * (HANDCUFFS_BANDS.perimeter.maximum / (2 * Math.PI) + CUFF.strand);
  draw.derive("length", chain + 2 * (2 * bore + 2 * CUFF.strand + box));
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHandcuffs.Affordance,
    AutoMovieArchetypeHandcuffs.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "handcuffs",
    draw,
  });
  const height: number = CUFF.boxHeight / 2;
  for (const [cuff, sign] of [
    ["worn", 1],
    ["linked", -1],
  ] as const) {
    // The ring's centre, its lock box's outer face at the chain's end; `sign`
    // points from the centre to the box.
    const centre: number = -sign * (chain / 2 + bore + box);
    const at: (angle: number) => IAutoMovieVector3 = (
      angle: number,
    ): IAutoMovieVector3 =>
      AutoMovieEngineVector3.create(
        centre + sign * centreline * Math.cos(angle),
        height,
        centreline * Math.sin(angle),
      );
    const step: number = Math.PI / CUFF.pieces;
    // The double strand on -Z from the pivot round to the lock box.
    for (let k: number = 0; k < CUFF.pieces; ++k)
      builder.rod(
        `${cuff}Double${k}`,
        CUFF.strand,
        at(Math.PI + k * step),
        at(Math.PI + (k + 1) * step),
        { color: NICKEL, round: true },
      );
    // The single strand on +Z from its toothed end in the box to the pivot.
    const single: string[] = [];
    for (let k: number = 0; k < CUFF.pieces; ++k) {
      const id: string = `${cuff}Single${k}`;
      builder.rod(id, CUFF.strand, at(k * step), at((k + 1) * step), {
        color: NICKEL,
        round: true,
      });
      single.push(id);
    }
    builder.box(
      `${cuff}Box`,
      AutoMovieEngineVector3.create(box, CUFF.boxHeight, CUFF.boxWidth),
      AutoMovieEngineVector3.create(centre + sign * (bore + box / 2), height, 0),
      { color: BOX },
    );
    builder.affordance({
      id: cuff === "worn" ? "swing" : "linkedSwing",
      kind: "hinge",
      // About the ring's axis at the pivot, turned so a positive travel swings
      // the strand's toothed end out of the box toward +Z.
      frame: AutoMovieArchetypeFrame.facing(
        at(Math.PI),
        AutoMovieEngineVector3.create(0, -sign, 0),
        AutoMovieEngineVector3.create(sign, 0, 0),
      ),
      extent: null,
      travel: CUFF.opening,
      parts: single,
    });
    builder.affordance({
      id: cuff === "worn" ? "wear" : "linkedWear",
      kind: "socket",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(centre, height, -bore),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(sign, 0, 0),
      ),
      extent: null,
    });
  }
  builder.span(
    "chain",
    builder.anchor(
      "wornBox",
      AutoMovieEngineVector3.create(-chain / 2, height, 0),
    ),
    builder.anchor(
      "linkedBox",
      AutoMovieEngineVector3.create(chain / 2, height, 0),
    ),
    CUFF.link,
    { color: NICKEL },
    chain,
  );
  builder.affordance({
    id: "hold",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * CUFF.link,
    length: chain,
  });
  return { success: true, value: builder.build(mass) };
}

/** The shape of CUFF. */
interface ICuff {
  /** The strands' radius, metres. */
  strand: number;

  /** The lock box's height along the ring's axis, metres. */
  boxHeight: number;

  /** The lock box's width across the pair, metres. */
  boxWidth: number;

  /** The chain's radius, metres. */
  link: number;

  /** The straight pieces drawing each strand's half of the ring. */
  pieces: number;

  /**
   * The single strand's widest swing out of the box, degrees: laid straight
   * out from the pivot. The real strand swings on through the double strand,
   * which the coarse ring does not draw.
   */
  opening: number;
}

/**
 * The coarse cuff's estimates, not read at a source: strands 7 mm thick, a
 * lock box 12 mm tall and 28 mm across, and a chain 6 mm across its links.
 */
const CUFF: Readonly<ICuff> = {
  strand: 0.0035,
  boxHeight: 0.012,
  boxWidth: 0.028,
  link: 0.003,
  pieces: 6,
  opening: 180,
};

/** The nickel finish. */
const NICKEL: string = "#c8ccd1";

/** The lock box's darker side plates. */
const BOX: string = "#9ea3a9";
