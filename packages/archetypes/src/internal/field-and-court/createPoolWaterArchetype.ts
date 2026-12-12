import { AutoMovieEngineMath } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypePoolWater } from "../../sport/AutoMovieArchetypePoolWater";
import { POOL_WATER_BANDS } from "./POOL_WATER_BANDS";
import { POOL_WATER_UNITS } from "./POOL_WATER_UNITS";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A rectangular pool water surface at local Y = 0, with positive Y up. */
export function createPoolWaterArchetype(
  params: AutoMovieArchetypePoolWater.IParams = {},
  seed?: number,
): AutoMovieArchetype.IAdmission<
  AutoMovieArchetype<"water", AutoMovieArchetypePoolWater.Dimension, null>
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePoolWater.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "poolWater",
      POOL_WATER_UNITS,
      seed,
      params,
      errors,
    );
  const {
    width,
    length,
  }: Record<AutoMovieArchetypePoolWater.Dimension, number> =
    draw.dimensions(POOL_WATER_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const x: number = width / 2;
  const z: number = length / 2;

  return {
    success: true,
    value: new AutoMovieArchetype<"water", AutoMovieArchetypePoolWater.Dimension, null>({
      archetype: draw.archetype,
      id: params.id ?? draw.archetype,
      name: "Pool water",
      parts: [
        {
          id: "surface",
          name: "Water surface",
          geometry: {
            type: "mesh",
            mesh: {
              positions: [-x, 0, -z, -x, 0, z, x, 0, z, x, 0, -z],
              normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
              indices: [0, 1, 2, 0, 2, 3],
              uvs: null,
              skin: null,
            },
          },
          material: "water",
          attachedBone: null,
          transform: null,
        },
      ],
      affordances: [
        {
          id: "water",
          kind: "surface",
          frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
          extent: null,
          width,
          depth: length,
        },
      ],
      materials: [
        {
          id: "water",
          name: "Pool water",
          baseColor: AutoMovieEngineMath.srgbHexToLinearColor("#439dc6"),
          metallic: 0,
          roughness: 0.42,
          emissive: null,
          opacity: 0.42,
          alphaMode: "blend",
          baseColorTexture: null,
        },
      ],
      properties: null,
      friction: null,
      kineticFriction: null,
      surfaces: {},
      material: null,
      restitution: null,
      drag: null,
      contact: null,
      fractures: [],
      masses: {},
      dimensions: draw.values,
      provenance: draw.provenance,
      spans: [],
    }),
  };
}
