import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeSnake } from "../../animals/AutoMovieArchetypeSnake";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IChainJoint } from "../chain-body/IChainJoint";
import { addChainHinges } from "../chain-body/addChainHinges";
import { SNAKE_BANDS } from "./SNAKE_BANDS";
import { SNAKE_SEGMENTS } from "./SNAKE_SEGMENTS";
import { SNAKE_UNITS } from "./SNAKE_UNITS";

/** Build the straight snake on its chain of hinges. */
export function createSnake(
  params: AutoMovieArchetypeSnake.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSnake.Affordance,
  AutoMovieArchetypeSnake.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSnake.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSnake.Dimension>(
      "snake",
      SNAKE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<"length", number>> =
    draw.dimensions(SNAKE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length;
  const count: number = SNAKE_SEGMENTS;
  const step: number = length / count;
  const girth: number = GIRTH * length;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSnake.Affordance,
    AutoMovieArchetypeSnake.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "skin",
    acoustic: "soft",
    id: params.id,
    name: "snake",
    draw,
  });

  // Each joint at its share of the length, its belly on the floor.
  const joints: IAutoMovieVector3[] = [];
  for (let k: number = 0; k <= count; k++) {
    const radius: number = girth * profile(k / count);
    joints.push(AutoMovieEngineVector3.create(0, radius, -k * step));
  }
  let volume: number = 0;
  const head: number = HEAD * girth;
  builder.ball("head", head, AutoMovieEngineVector3.create(0, head, -head), {
    color: SCALES,
  });
  volume += (4 / 3) * Math.PI * head ** 3;
  const chain: IChainJoint<AutoMovieArchetypeSnake.Affordance>[] = [];
  for (let i: number = 0; i < count; i++) {
    const from: IAutoMovieVector3 = joints[i]!;
    const to: IAutoMovieVector3 = joints[i + 1]!;
    const radius: number = (from.y + to.y) / 2;
    builder.rod(`segment-${i}`, radius, from, to, { color: SCALES });
    volume += Math.PI * radius ** 2 * step;
    if (i === 0) continue;
    // The ball that closes the joint ahead turns with this link.
    builder.ball(`joint-${i}`, from.y, from, { color: SCALES });
    chain.push({
      id: `segment${i}`,
      at: from,
      parts: [`segment-${i}`, `joint-${i}`],
    });
  }
  addChainHinges(builder, chain, BEND);
  return { success: true, value: builder.build(draw.derive("mass", volume * TISSUE_DENSITY)) };
}

/**
 * The body's radius at a share of the length from the snout, of its greatest:
 * a neck narrower than the trunk, the trunk full from a third of the length
 * to the vent, and the tail tapering to a point. Provisional shares read off
 * a corn snake's outline; no measurement supports them.
 *
 * @param share Snout 0 to tail tip 1.
 * @returns The radius's share of the greatest.
 */
function profile(share: number): number {
  if (share < TRUNK) return NECK + ((1 - NECK) * share) / TRUNK;
  if (share <= VENT) return 1;
  return 1 - ((1 - TIP) * (share - VENT)) / (1 - VENT);
}

/** The trunk's greatest radius over the length, provisional. */
const GIRTH: number = 0.02;

/** The head's radius over the trunk's greatest, provisional. */
const HEAD: number = 0.95;

/** The neck's radius over the trunk's greatest, provisional. */
const NECK: number = 0.7;

/** Where the trunk is full, share of the length from the snout, provisional. */
const TRUNK: number = 0.3;

/** The vent, where the tail begins, share of the length, provisional. */
const VENT: number = 0.85;

/** The tail tip's radius over the trunk's greatest, provisional. */
const TIP: number = 0.15;

/**
 * Degrees each hinge bends either way: the body behind the joint swung
 * square to either side, the widest bend one drawn link shows.
 */
const BEND: number = 90;

/**
 * Soft tissue's density, about water's, kilograms per cubic metre;
 * provisional.
 */
const TISSUE_DENSITY: number = 1050;

/** A corn snake's orange-red. */
const SCALES: string = "#c4643e";
