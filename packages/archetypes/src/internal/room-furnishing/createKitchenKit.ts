import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieFurnishingClearance,
  IAutoMovieModel,
  IAutoMoviePropBox,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { createRangeArchetype } from "../cabinet-and-appliance/createRangeArchetype";
import { createRefrigeratorArchetype } from "../cabinet-and-appliance/createRefrigeratorArchetype";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import { createTableArchetype } from "../table-geometry/createTableArchetype";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import { ROOM_CLEARANCES } from "./ROOM_CLEARANCES";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";

/**
 * Furnish a kitchen: one run along the `-z` wall of a refrigerator, a counter,
 * a range and a second counter, each abutting the one before.
 *
 * The roles are `refrigerator`, `counter-1`, `range` and `counter-2`; each
 * producer affordance is `<role>/<affordance id>`. The refrigerator starts at
 * the run's corner. Each counter and the range keeps the NKBA work aisle in
 * front of it, as wide as its own box and named `work aisle`:
 * ROOM_CLEARANCES.workAisle for one cook and
 * ROOM_CLEARANCES.sharedWorkAisle for two. A room too shallow for the
 * aisle is refused naming it. No archetype draws a kitchen sink, so the kit has
 * no sink role; a production that needs one adds a coarse form. The figures are
 * a coarse layout rule, not a code compliance claim.
 *
 * @param params The room layout and the number of cooks.
 * @returns A reusable room definition that reports invalid cook counts or
 *   the role and work aisle that prevented furnishing.
 */
export function createKitchenKit(
  params: AutoMovieArchetypeEnvironmentFurnishing.IKitchenKitParams,
): IAutoMovieEnvironmentItem["use"] {
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params);
  const cooks: number = params.cooks ?? 1;
  const aisle: number = (
    cooks === 1 ? ROOM_CLEARANCES.workAisle : ROOM_CLEARANCES.sharedWorkAisle
  ).depth;
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    if (cooks !== 1 && cooks !== 2)
      return refuseFurnishRoomLayout(context.id, layout.refusals, createArchetypeError({
        kind: "parameter",
        archetype: context.id,
        axis: "cooks",
        value: cooks,
        feasible: { kind: "range", minimum: 1, maximum: 2, unit: "" },
        reason: `${context.id} cooks must be 1 or 2: ${cooks}`,
        fix: "Use the aisle for one cook or the shared aisle for two cooks.",
      }));
    if (layout.refusals.length !== 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals);
    const seed: number | undefined = context.seed;
    function draw(role: string): number | undefined {
      return seed === undefined ? undefined : deriveArchetypeSeed(seed, role);
    }
    const refrigerator: IAutoMovieModel = requireStockArchetype(createRefrigeratorArchetype(
      {},
      draw("refrigerator"),
    ));
    const counter: IAutoMovieModel = requireStockArchetype(createTableArchetype(
      { kind: "counter" },
      draw("counter"),
    ));
    const range: IAutoMovieModel = requireStockArchetype(createRangeArchetype({}, draw("range")));
    const counterBox: IAutoMoviePropBox = measureFurnishRoom(counter);

    // A run piece after the one before, keeping the work aisle across its own
    // front face.
    function work(
      model: IAutoMovieModel,
      bounds: IAutoMoviePropBox,
      after: string,
    ): IResolveFurnishingPiecesPiece {
      const clear: IAutoMovieFurnishingClearance = {
        name: "work aisle",
        depth: aisle,
        width: bounds.max.x - bounds.min.x,
      };
      return {
        model,
        bounds,
        place: { kind: "wall", wall: "-z", after },
        clear: [clear],
      };
    }
    return furnishRoom(context, {
      layout,
      pieces: {
        refrigerator: {
          model: refrigerator,
          bounds: measureFurnishRoom(refrigerator),
          place: { kind: "wall", wall: "-z" },
        },
        "counter-1": work(counter, counterBox, "refrigerator"),
        range: work(range, measureFurnishRoom(range), "counter-1"),
        "counter-2": work(counter, counterBox, "range"),
      },
    });
  };
}
