import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieModel,
  IAutoMoviePropBox,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { createSeat } from "../seat-geometry/createSeat";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import { createTableArchetype } from "../table-geometry/createTableArchetype";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";

/**
 * Furnish a room with a service counter and dining groups of one table and two
 * chairs.
 *
 * Place the kit at the centre of a floor with its local +Z facing customers
 * from the service counter. Name a role as `counter`, `table-1`,
 * `table-1/chair-near` on +Z or `table-1/chair-far` on -Z. Append the prop's
 * native affordance id to place or address a contact. For example,
 * `table-1/stack` is the support for a cup and `table-1/chair-near/seat` is a
 * sitting contact. The grid, aisle and approach reservations remain in the room
 * frame when the room is rotated.
 *
 * @param params The room layout and positive number of dining tables.
 * @returns A reusable room definition. Its placement returns the staged props
 *   or the table count or clearance that prevented furnishing.
 */
export function createCafeKit(
  params: AutoMovieArchetypeEnvironmentFurnishing.ICafeKitParams,
): IAutoMovieEnvironmentItem["use"] {
  const tables: number = params.tables;
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params, { count: tables, capacity: "tables" });
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    if (layout.refusals.length !== 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals);
    const seed: number | undefined = context.seed;
    const counter: IAutoMovieModel = requireStockArchetype(createTableArchetype(
      { kind: "serviceCounter" },
      seed === undefined ? undefined : deriveArchetypeSeed(seed, "counter"),
    ));
    const table: IAutoMovieModel = requireStockArchetype(createTableArchetype(
      { kind: "dining" },
      seed === undefined ? undefined : deriveArchetypeSeed(seed, "table"),
    ));
    const chair: IAutoMovieModel = requireStockArchetype(createSeat(
      { kind: "dining" },
      seed === undefined ? undefined : deriveArchetypeSeed(seed, "chair"),
    ));
    const counterBox: IAutoMoviePropBox = measureFurnishRoom(counter);
    const tableBox: IAutoMoviePropBox = measureFurnishRoom(table);
    const chairBox: IAutoMoviePropBox = measureFurnishRoom(chair);
    return furnishRoom(context, {
      layout,
      pieces: {
        // The counter centred on the back wall, with an approach as deep as
        // the aisle and at least as wide across its service side.
        counter: {
          model: counter,
          bounds: counterBox,
          place: {
            kind: "wall",
            wall: "-z",
            offset:
              (layout.width - (counterBox.max.x - counterBox.min.x)) / 2,
          },
          clear: [{ depth: layout.aisle }],
        },
      },
      grid: {
        count: tables,
        capacity: "tables",
        prefix: "table",
        group: [
          { role: "", model: table, bounds: tableBox, x: 0, z: 0, heading: 0 },
          {
            role: "chair-near",
            model: chair,
            bounds: chairBox,
            x: 0,
            z: tableBox.max.z + chairBox.max.z,
            heading: 180,
          },
          {
            role: "chair-far",
            model: chair,
            bounds: chairBox,
            x: 0,
            z: tableBox.min.z - chairBox.max.z,
            heading: 0,
          },
        ],
      },
    });
  };
}
