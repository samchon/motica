import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionComposedEnd,
  IAutoMovieConstructionSkinCut,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

export function sectionConstructionComposedEnd(
  name: string,
  surface: IAutoMovieSolidSurface,
  cut: IAutoMovieConstructionSkinCut.ICut,
  into: 1 | -1,
  samples: number,
): IAutoMovieResult<IAutoMovieConstructionComposedEnd.ISection, IAutoMovieGeometryError, null> {
  let sum: AutoMovieVector3Tuple = [0, 0, 0];
  for (let k: number = 0; k < samples; ++k) {
    const psi: number = (2 * Math.PI * k) / samples;
    const root = cut.at(psi);
    if (!root.success) return root;
    const sampled = surface.jet(root.value.station, psi);
    if (!sampled.success) return sampled;
    const along = AutoMovieEngineSolidVector.unit(sampled.value.u);
    if (along !== null) sum = AutoMovieEngineSolidVector.add(sum, AutoMovieEngineSolidVector.scale(along, into));
  }
  const axis: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    sum,
  );
  if (axis === null)
    return refuseGeometry("construction", `the stations of ${name} have no mean direction across its section`);
  const section: IAutoMovieConstructionComposedEnd.ISection = {
    name,
    axis,
    at(psi: number): ReturnType<IAutoMovieConstructionComposedEnd.ISection["at"]> {
      const root = cut.at(psi);
      if (!root.success) return root;
      const { station, first: slope, second: bend } = root.value;
      const sampled = surface.jet(station, psi);
      if (!sampled.success) return sampled;
      const j: IAutoMovieSolidSurface.IJet = sampled.value;
      return { ...sampled, value: {
        point: j.p,
        first: AutoMovieEngineSolidVector.add(
          AutoMovieEngineSolidVector.scale(j.u, slope),
          j.v,
        ),
        second: AutoMovieEngineSolidVector.combine([
          [slope * slope, j.uu],
          [2 * slope, j.uv],
          [1, j.vv],
          [bend, j.u],
        ]),
      } };
    },
  };
  return { success: true, value: section };
}
