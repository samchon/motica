import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieModel,
  IAutoMoviePropBox,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { createSeat } from "../seat-geometry/createSeat";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import { createBookcaseArchetype } from "../storage-mechanisms/createBookcaseArchetype";
import { createTableArchetype } from "../table-geometry/createTableArchetype";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";

/**
 * Furnish a living room: a sofa centred on the `-z` wall, a coffee table facing
 * it, two armchairs facing the sofa across the table and a bookcase centred on
 * the `-x` wall.
 *
 * The roles are `sofa`, `coffee`, `armchair-left` (on the sofa's local -X
 * side), `armchair-right` and `bookcase`; each producer affordance is
 * `<role>/<affordance id>`, such as `sofa/seat`. The coffee table stands
 * `tableGap` metres of clear floor out from the sofa's front face, centred on
 * it. Each armchair faces the sofa with its front face `tableGap` beyond the
 * table's far face, and the two stand `tableGap` apart, centred on the sofa.
 * The room is measured from its floor centre and follows the kit's placement
 * frame. No clearance is cited: no published standard read for this kit gives a
 * distance between a sofa and a coffee table.
 *
 * @param params The room layout and the sofa-to-table gap.
 * @returns A reusable room definition that reports the role that prevented
 *   furnishing.
 */
export function createLivingRoomKit(
  params: AutoMovieArchetypeEnvironmentFurnishing.ILivingRoomKitParams,
  defaultGap: number,
): IAutoMovieEnvironmentItem["use"] {
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params);
  const { width, depth } = layout;
  const gap: number = params.tableGap ?? defaultGap;
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    const seed: number | undefined = context.seed;
    function draw(role: string): number | undefined {
      return seed === undefined ? undefined : deriveArchetypeSeed(seed, role);
    }
    if (gap < 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals, createArchetypeError({
        kind: "parameter",
        archetype: context.id,
        axis: "tableGap",
        value: gap,
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "m" },
        reason: `${context.id} tableGap needs a nonnegative distance: ${gap}`,
        fix: "Give the sofa-to-table gap in nonnegative metres.",
      }));
    if (layout.refusals.length !== 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals);
    const sofa: IAutoMovieModel = requireStockArchetype(createSeat({ kind: "sofa" }, draw("sofa")));
    const coffee: IAutoMovieModel = requireStockArchetype(createTableArchetype(
      { kind: "coffee" },
      draw("coffee"),
    ));
    const armchair: IAutoMovieModel = requireStockArchetype(createSeat(
      { kind: "armchair" },
      draw("armchair"),
    ));
    const bookcase: IAutoMovieModel = requireStockArchetype(createBookcaseArchetype(
      {},
      draw("bookcase"),
    ));
    const sofaBox: IAutoMoviePropBox = measureFurnishRoom(sofa);
    const coffeeBox: IAutoMoviePropBox = measureFurnishRoom(coffee);
    const armchairBox: IAutoMoviePropBox = measureFurnishRoom(armchair);
    const bookcaseBox: IAutoMoviePropBox = measureFurnishRoom(bookcase);

    // The armchairs' front faces stand past the table's far face, and their
    // boxes sit side by side with `gap` between them.
    const across: number = gap + (coffeeBox.max.z - coffeeBox.min.z) + gap;
    const beside: number = (armchairBox.max.x - armchairBox.min.x + gap) / 2;
    return furnishRoom(context, {
      layout,
      pieces: {
        sofa: {
          model: sofa,
          bounds: sofaBox,
          place: {
            kind: "wall",
            wall: "-z",
            offset: (width - (sofaBox.max.x - sofaBox.min.x)) / 2,
          },
        },
        coffee: {
          model: coffee,
          bounds: coffeeBox,
          place: { kind: "facing", target: "sofa", distance: gap },
        },
        "armchair-left": {
          model: armchair,
          bounds: armchairBox,
          place: {
            kind: "facing",
            target: "sofa",
            distance: across,
            offset: -beside,
          },
        },
        "armchair-right": {
          model: armchair,
          bounds: armchairBox,
          place: {
            kind: "facing",
            target: "sofa",
            distance: across,
            offset: beside,
          },
        },
        bookcase: {
          model: bookcase,
          bounds: bookcaseBox,
          place: {
            kind: "wall",
            wall: "-x",
            offset: (depth - (bookcaseBox.max.x - bookcaseBox.min.x)) / 2,
          },
        },
      },
    });
  };
}
