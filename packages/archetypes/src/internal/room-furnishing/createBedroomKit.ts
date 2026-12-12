import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieFurnishingClearance,
  IAutoMovieModel,
  IAutoMoviePropBox,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { createPlatformBedArchetype } from "../bed-geometry/createPlatformBedArchetype";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { createDrawerUnitArchetype } from "../storage-mechanisms/createDrawerUnitArchetype";
import { createHingedCabinetArchetype } from "../storage-mechanisms/createHingedCabinetArchetype";
import { ROOM_CLEARANCES } from "./ROOM_CLEARANCES";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";

/**
 * Furnish a bedroom: a bed with its head centred on the `-z` wall, and a
 * wardrobe and a chest on the `+z` wall facing the bed's foot.
 *
 * The roles are `bed`, `wardrobe` and `chest`; each producer affordance is
 * `<role>/<affordance id>`, such as `bed/surface`. The bed keeps the clear
 * floor of ROOM_CLEARANCES.bedSide beside both long sides, the 2010 ADA
 * Standards' parallel approach of 806.2.3, named `left side` and `right side`.
 * The wardrobe starts at the `+z` wall's run corner and the chest follows it
 * `chestGap` metres along the run; each keeps the forward-approach clear floor
 * of ROOM_CLEARANCES.clearFloor in front, named `forward approach`. A
 * room narrower than the bed plus both side clearances is refused naming the
 * bed's side clearance, and one shallower than the bed plus the wardrobe and
 * its clear floor is refused naming the wardrobe. The figures are a coarse
 * layout rule, not an accessibility or code compliance claim.
 *
 * @param params The room layout, the bed size and the wardrobe-to-chest gap.
 * @returns A reusable room definition that reports the role or clearance
 *   that prevented furnishing.
 */
export function createBedroomKit(
  params: AutoMovieArchetypeEnvironmentFurnishing.IBedroomKitParams,
  defaultGap: number,
): IAutoMovieEnvironmentItem["use"] {
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params);
  const chestGap: number = params.chestGap ?? defaultGap;
  const bedKind = params.bed ?? "double";
  const front: IAutoMovieFurnishingClearance = {
    name: "forward approach",
    depth: ROOM_CLEARANCES.clearFloor.depth,
    width: ROOM_CLEARANCES.clearFloor.width!,
  };
  const bedSides: IAutoMovieFurnishingClearance[] = (["left", "right"] as const).map(
    (side) => ({
      side,
      name: `${side} side`,
      depth: ROOM_CLEARANCES.bedSide.depth,
      width: ROOM_CLEARANCES.bedSide.width!,
    }),
  );
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    const seed: number | undefined = context.seed;
    function draw(role: string): number | undefined {
      return seed === undefined ? undefined : deriveArchetypeSeed(seed, role);
    }
    if (chestGap < 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals, createArchetypeError({
        kind: "parameter",
        archetype: context.id,
        axis: "chestGap",
        value: chestGap,
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "m" },
        reason: `${context.id} chestGap needs a nonnegative distance: ${chestGap}`,
        fix: "Give the wardrobe-to-chest gap in nonnegative metres.",
      }));
    if (layout.refusals.length !== 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals);
    const bed: IAutoMovieModel = requireStockArchetype(createPlatformBedArchetype(
      { kind: bedKind },
      draw("bed"),
    ));
    const wardrobe: IAutoMovieModel = requireStockArchetype(createHingedCabinetArchetype(
      { kind: "wardrobe" },
      draw("wardrobe"),
    ));
    const chest: IAutoMovieModel = requireStockArchetype(createDrawerUnitArchetype(
      { kind: "chest" },
      draw("chest"),
    ));
    const bedBox: IAutoMoviePropBox = measureFurnishRoom(bed);
    return furnishRoom(context, {
      layout,
      pieces: {
        bed: {
          model: bed,
          bounds: bedBox,
          place: {
            kind: "wall",
            wall: "-z",
            offset: (layout.width - (bedBox.max.x - bedBox.min.x)) / 2,
          },
          clear: bedSides,
        },
        wardrobe: {
          model: wardrobe,
          bounds: measureFurnishRoom(wardrobe),
          place: { kind: "wall", wall: "+z" },
          clear: [front],
        },
        chest: {
          model: chest,
          bounds: measureFurnishRoom(chest),
          place: { kind: "wall", wall: "+z", after: "wardrobe", gap: chestGap },
          clear: [front],
        },
      },
    });
  };
}
