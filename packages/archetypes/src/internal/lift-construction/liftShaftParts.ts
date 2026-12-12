import {
  AutoMovieEngineGeometry,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieGeometryError, IAutoMovieModelPart, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { ILiftShaftPartsProps } from "./ILiftShaftPartsProps";
import { boxLiftShaftParts } from "./boxLiftShaftParts";

/**
 * Form the side, back and slotted front walls of an upright lift shaft.
 * Openings are measured in the front wall's own metre plane. The side walls run
 * between the front and rear plates without entering the cab clearance.
 */
export function liftShaftParts(
  props: ILiftShaftPartsProps,
): IAutoMovieResult<IAutoMovieModelPart[], IAutoMovieGeometryError, null> {
  const { thickness, width, height, openings, centerY, front, back, material } =
    props;
  const mesh = AutoMovieEngineGeometry.buildWall({ width, height, depth: thickness, openings });
  if (!mesh.success) return mesh;
  const parts: IAutoMovieModelPart[] = [
    {
      id: "front",
      name: null,
      geometry: {
        type: "mesh",
        mesh: mesh.value,
      },
      material,
      attachedBone: null,
      transform: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, centerY, front - thickness / 2),
      ),
    },
    boxLiftShaftParts(
      "back",
      material,
      width,
      height,
      thickness,
      AutoMovieEngineVector3.create(0, centerY, back + thickness / 2),
    ),
    ...[-1, 1].map(
      (side: number): IAutoMovieModelPart =>
        boxLiftShaftParts(
          `side-${side}`,
          material,
          thickness,
          height,
          front - back - 2 * thickness,
          AutoMovieEngineVector3.create(
            (side * (width - thickness)) / 2,
            centerY,
            (front + back) / 2,
          ),
        ),
    ),
  ];
  return { success: true, value: parts, warnings: mesh.warnings };
}
