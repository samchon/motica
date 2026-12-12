import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { EQUINE_HARNESS_ENDS } from "./EQUINE_HARNESS_ENDS";
import { EQUINE_HARNESS_SIDES } from "./EQUINE_HARNESS_SIDES";

/**
 * The traces and the driving lines between a cart and the horse in harness that
 * draws it, for `AutoMovieArchetypeRide.towed`'s `lines`: a trace from each
 * point of draft at the breast collar's end to its end of the cart's single
 * tree, and a driving line from each bit ring through the neck strap's ring and
 * the saddle's terret to the driver's held run (Harness Stuff: the reins pass
 * from the bit through the rings on the breastplate's neck strap, then the
 * saddle's terrets, to the driver).
 */
export function linesCartArchetype(
  cart: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>,
  held?: AutoMovieArchetypeCart.Held,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.ILine[]> {
  if (
    !cart.affordances.some(
      (a: { id: string }): boolean => a.id === "leftLine",
    )
  )
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "cart",
      axis: "kind",
      value: cart.name,
      feasible: { kind: "alternatives", values: ["cart"] },
      reason: `the ${cart.name} has no single tree and no driving lines`,
      fix: "draw a cart kind built for a horse in harness",
    });
  const spread: number = rigEquineArchetype(cart.dimensions).draft
    .x;
  function ball(part: string): AutoMovieArchetypeSpan.IEnd {
    return {
      type: "part",
      part,
      at: { x: 0, y: 0, z: 0 },
    };
  }
  const traces: AutoMovieArchetypeRide.ILine[] = EQUINE_HARNESS_SIDES.map(
    ([side, sign]: readonly [
      "left" | "right",
      number,
    ]): AutoMovieArchetypeRide.ILine => ({
      id: `trace-${side}`,
      radius: AutoMovieArchetypeCart.TRACE,
      points: [
        { type: "leader", leader: ball(EQUINE_HARNESS_ENDS.draft[side]) },
        {
          type: "trailer",
          trailer: {
            type: "part",
            part: "single-tree",
            at: { x: 0, y: sign * spread, z: 0 },
          },
        },
      ],
    }),
  );
  const driving: AutoMovieArchetypeRide.ILine[] = EQUINE_HARNESS_SIDES.map(
    ([side]: readonly [
      "left" | "right",
      number,
    ]): AutoMovieArchetypeRide.ILine => ({
      id: `line-${side}`,
      radius: AutoMovieArchetypeCart.LINE / 2,
      points: [
        { type: "leader", leader: ball(EQUINE_HARNESS_ENDS.bit[side]) },
        { type: "leader", leader: ball(EQUINE_HARNESS_ENDS.ring[side]) },
        { type: "leader", leader: ball(EQUINE_HARNESS_ENDS.terret[side]) },
        held === undefined
          ? {
              type: "trailer",
              trailer: {
                type: "affordance",
                affordance: `${side}LineEnd`,
              },
            }
          : {
              type: "held",
              held: (seconds: number): IAutoMovieVector3 =>
                held(side, seconds),
            },
      ],
    }),
  );
  return { success: true, value: [...traces, ...driving] };
}
