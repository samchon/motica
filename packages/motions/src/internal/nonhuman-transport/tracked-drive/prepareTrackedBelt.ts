import type {
  IAutoMovieTransform,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "../refuseVehicleDrive";

import type { ITrackedBelt } from "./ITrackedBelt";
import type { ITrackedBeltInput } from "./ITrackedBeltInput";
import type { ITrackedShoe } from "./ITrackedShoe";
import { prepareTrackedShoe } from "./prepareTrackedShoe";

/**
 * Prepare a belt's shoes, spaced evenly from its path's first vertex.
 *
 * The stations ascend, so the conveyor prepares all of them as one reader
 * (`IAutoMovieMotionConveyor.IPrepared.prepareStations`): each write reads the
 * displacement once and searches for one segment, then walks to the others,
 * as Godot's `Curve3D::sample_baked` searches its baked distances once per
 * sample (godot 7c97c297, scene/resources/curve.cpp). The rest frames at zero
 * displacement come from the same reader.
 *
 * Per write: one station read for all `n` shoes, then each shoe's closed-form
 * slides and hinge. Once in preparation: the station reader and each shoe.
 *
 * @returns The belt's writer, or the first shoe's refusal.
 */
export function prepareTrackedBelt<Link extends string>({
  belt,
  field,
  conveyor,
  links,
  driven,
}: ITrackedBeltInput<Link>): ITrackedBelt<Link> | VehicleDriveRefusal {
  const frames: (displacement: number) => readonly IAutoMovieTransform[] =
    conveyor.prepareStations(
      belt.shoes.map(
        (_: Link, i: number): number => (conveyor.length * i) / belt.shoes.length,
      ),
    );
  const origins: readonly IAutoMovieTransform[] = frames(0);
  const shoes: ITrackedShoe<Link>[] = [];
  for (const [i, shoe] of belt.shoes.entries()) {
    const prepared: ITrackedShoe<Link> | VehicleDriveRefusal =
      prepareTrackedShoe({
        shoe,
        field: field + ".shoes[" + i + "]",
        path: belt.path,
        origin: origins[i]!,
        links,
        driven,
      });
    if ("success" in prepared) return prepared;
    shoes.push(prepared);
  }
  return {
    write: (displacement: number, travels: Partial<Record<Link, number>>): void => {
      const sampled: readonly IAutoMovieTransform[] = frames(displacement);
      for (let k: number = 0; k < shoes.length; ++k)
        shoes[k]!.write(sampled[k]!, travels);
    },
  };
}
