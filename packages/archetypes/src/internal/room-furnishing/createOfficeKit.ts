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
import { createBookcaseArchetype } from "../storage-mechanisms/createBookcaseArchetype";
import { createDrawerUnitArchetype } from "../storage-mechanisms/createDrawerUnitArchetype";
import { createTableArchetype } from "../table-geometry/createTableArchetype";
import { ROOM_CLEARANCES } from "./ROOM_CLEARANCES";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";

/**
 * Furnish an office: repeated desks, each with an office chair facing it, on
 * the room's grid, a filing cabinet on the `-x` wall and a bookcase on the `+x`
 * wall.
 *
 * The roles are `filing`, `bookcase`, `desk-1`, `desk-1/chair` and so on for
 * each desk; each producer affordance is `<role>/<affordance id>`, such as
 * `desk-1/chair/seat`. Each chair stands on its desk's local +Z side, turned to
 * face the desk, with its front at the desk's edge. The filing cabinet stands
 * near the `-x` wall's run corner, as far from it as its clear floor overhangs
 * the cabinet, and keeps the forward-approach clear floor of
 * ROOM_CLEARANCES.clearFloor in front, named `forward approach`; the
 * bookcase starts at the `+x` wall's run corner. The desk groups take the first
 * grid slots clear of both and of that clearance. The figure is a coarse layout
 * rule, not an accessibility claim.
 *
 * @param params The room layout and the positive number of desks.
 * @returns A reusable room definition that reports the role, clearance or
 *   desk capacity that prevented furnishing.
 */
export function createOfficeKit(
  params: AutoMovieArchetypeEnvironmentFurnishing.IOfficeKitParams,
): IAutoMovieEnvironmentItem["use"] {
  const desks: number = params.desks;
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params, { count: desks, capacity: "desks" });
  const approach: number = ROOM_CLEARANCES.clearFloor.width!;
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    if (layout.refusals.length !== 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals);
    const seed: number | undefined = context.seed;
    function draw(role: string): number | undefined {
      return seed === undefined ? undefined : deriveArchetypeSeed(seed, role);
    }
    const desk: IAutoMovieModel = requireStockArchetype(createTableArchetype(
      { kind: "desk" },
      draw("desk"),
    ));
    const chair: IAutoMovieModel = requireStockArchetype(createSeat(
      { kind: "office" },
      draw("chair"),
    ));
    const filing: IAutoMovieModel = requireStockArchetype(createDrawerUnitArchetype(
      { kind: "filingCabinet" },
      draw("filing"),
    ));
    const bookcase: IAutoMovieModel = requireStockArchetype(createBookcaseArchetype(
      {},
      draw("bookcase"),
    ));
    const deskBox: IAutoMoviePropBox = measureFurnishRoom(desk);
    const chairBox: IAutoMoviePropBox = measureFurnishRoom(chair);
    const filingBox: IAutoMoviePropBox = measureFurnishRoom(filing);

    // A clear floor wider than the cabinet overhangs it equally on both sides,
    // so the cabinet stands that overhang from the corner.
    const overhang: number = Math.max(
      0,
      (approach - (filingBox.max.x - filingBox.min.x)) / 2,
    );
    return furnishRoom(context, {
      layout,
      pieces: {
        filing: {
          model: filing,
          bounds: filingBox,
          place: { kind: "wall", wall: "-x", offset: overhang },
          clear: [
            {
              name: "forward approach",
              depth: ROOM_CLEARANCES.clearFloor.depth,
              width: approach,
            },
          ],
        },
        bookcase: {
          model: bookcase,
          bounds: measureFurnishRoom(bookcase),
          place: { kind: "wall", wall: "+x" },
        },
      },
      grid: {
        count: desks,
        capacity: "desks",
        prefix: "desk",
        group: [
          { role: "", model: desk, bounds: deskBox, x: 0, z: 0, heading: 0 },
          {
            role: "chair",
            model: chair,
            bounds: chairBox,
            x: 0,
            z: deskBox.max.z + chairBox.max.z,
            heading: 180,
          },
        ],
      },
    });
  };
}
