import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieModel,
  IAutoMoviePropBox,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { createBenchArchetype } from "../load-models/createBenchArchetype";
import { createDumbbellArchetype } from "../load-models/createDumbbellArchetype";
import { deriveArchetypeSeed } from "../seeded-parameters/deriveArchetypeSeed";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";

/**
 * Furnish a room with bench and free-weight stations.
 *
 * Each station has one bench and one dumbbell on each side, resting on the
 * floor. A bench's +Z end faces its seated approach. Use `bench-1/seat` for a
 * sitting contact and `bench-1/dumbbell-left/grip` to aim at a weight. Left
 * means +X for a person facing local +Z. The room layout is measured from the
 * floor centre and follows the kit's placement frame.
 *
 * @param params The useful room layout and positive number of stations.
 * @returns A reusable room definition. Its placement returns the staged props
 *   or the station capacity or clearance that prevented furnishing.
 */
export function createGymKit(
  params: AutoMovieArchetypeEnvironmentFurnishing.IGymKitParams,
): IAutoMovieEnvironmentItem["use"] {
  const stations: number = params.stations;
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params, { count: stations, capacity: "stations" });
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    if (layout.refusals.length !== 0)
      return refuseFurnishRoomLayout(context.id, layout.refusals);
    const seed: number | undefined = context.seed;
    const benchResult = createBenchArchetype(
      { kind: "flat" },
      seed === undefined ? undefined : deriveArchetypeSeed(seed, "bench"),
    );
    const dumbbellResult = createDumbbellArchetype(
      {},
      seed === undefined ? undefined : deriveArchetypeSeed(seed, "dumbbell"),
    );
    const warnings = [...(benchResult.warnings ?? []), ...(dumbbellResult.warnings ?? [])];
    if (!benchResult.success || !dumbbellResult.success)
      return {
        success: false,
        value: null,
        errors: [
          ...(benchResult.success ? [] : benchResult.errors),
          ...(dumbbellResult.success ? [] : dumbbellResult.errors),
        ],
        warnings,
      };
    const bench: IAutoMovieModel = benchResult.value;
    const dumbbell: IAutoMovieModel = dumbbellResult.value;
    const benchBox: IAutoMoviePropBox = measureFurnishRoom(bench);
    const weightBox: IAutoMoviePropBox = measureFurnishRoom(dumbbell);
    const furnished = furnishRoom(context, {
      layout,
      grid: {
        count: stations,
        capacity: "stations",
        prefix: "bench",
        group: [
          { role: "", model: bench, bounds: benchBox, x: 0, z: 0, heading: 0 },
          {
            role: "dumbbell-left",
            model: dumbbell,
            bounds: weightBox,
            x: benchBox.max.x - weightBox.min.x,
            z: 0,
            heading: 0,
          },
          {
            role: "dumbbell-right",
            model: dumbbell,
            bounds: weightBox,
            x: benchBox.min.x - weightBox.max.x,
            z: 0,
            heading: 0,
          },
        ],
      },
    });
    return { ...furnished, warnings: [...warnings, ...(furnished.warnings ?? [])] };
  };
}
