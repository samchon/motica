import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieColor,
  IAutoMovieMaterial,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetypeCyclingHelmet } from "../../props/AutoMovieArchetypeCyclingHelmet";
import { UP } from "../world-axes/UP";
import { createCyclingHelmetArchetype } from "./createCyclingHelmetArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

interface IHelmetCase {
  id: string;
  params: AutoMovieArchetypeCyclingHelmet.IParams;
  seed?: number;
}

type SegmentDistance = ReturnType<
  ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance>
>;

const HELMETS: readonly IHelmetCase[] = [
  {
    id: "lower-helmet",
    params: { width: 0.2, depth: 0.26, height: 0.14, mass: 0.22 },
  },
  { id: "saved-helmet", params: {}, seed: 1 },
  {
    id: "upper-helmet",
    params: { width: 0.22, depth: 0.28, height: 0.16, mass: 0.3 },
  },
];
const DOWN: IAutoMovieVector3 = AutoMovieEngineVector3.scale(UP, -1);
const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
const RED: IAutoMovieColor =
  AutoMovieEngineMath.srgbHexToLinearColor("#d33f2f");
const MOUTH_POINTS: readonly IAutoMovieVector3[] = [
  { x: 0, y: 0, z: 0 },
  { x: -0.018, y: 0, z: 0 },
  { x: 0.018, y: 0, z: 0 },
  { x: 0, y: 0, z: -0.018 },
  { x: 0, y: 0, z: 0.018 },
];

describe("createCyclingHelmetArchetype", (): void => {
  for (const row of HELMETS) {
    test(`keeps ${row.id} open below the crown and places both grips on its shell`, (): void => {
      const model: Extract<ReturnType<typeof createCyclingHelmetArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(createCyclingHelmetArchetype({ ...row.params, id: row.id }, row.seed));
      const { width, depth, height, mass }: typeof model.dimensions =
        model.dimensions;
      assert.ok(
        width !== undefined &&
          depth !== undefined &&
          height !== undefined &&
          mass !== undefined,
        "every drawn dimension",
      );
      const roof: number = height - 0.02;
      const shapes: IAutoMoviePhysicalShape[] = model.shapes();
      const byId: ReadonlyMap<string, IAutoMoviePhysicalShape> = new Map(
        shapes.map(
          (shape: IAutoMoviePhysicalShape): [string, IAutoMoviePhysicalShape] => [
            shape.id,
            shape,
          ],
        ),
      );
      const x: ReturnType<typeof archetypeExtent> = archetypeExtent(shapes, "x");
      const y: ReturnType<typeof archetypeExtent> = archetypeExtent(shapes, "y");
      const z: ReturnType<typeof archetypeExtent> = archetypeExtent(shapes, "z");

      assert.equal(model.id, row.id);
      if (row.seed === undefined)
        assert.deepEqual(
          [width, depth, height, mass],
          [row.params.width, row.params.depth, row.params.height, row.params.mass],
          "fixed dimensions",
        );
      assert.ok(
        vclose({ x: x.low, y: y.low, z: z.low }, {
          x: -width / 2,
          y: 0,
          z: -depth / 2,
        }),
        "model minimum",
      );
      assert.ok(
        vclose({ x: x.high, y: y.high, z: z.high }, {
          x: width / 2,
          y: height,
          z: depth / 2,
        }),
        "model maximum",
      );
      assert.equal(model.physicalMaterial, "composite");
      assert.ok(nclose(model.properties.mass, mass));
      assert.ok(nclose(model.properties.centerOfMass.x, 0));
      assert.ok(nclose(model.properties.centerOfMass.z, 0));
      for (const moment of [
        model.properties.inertia.xx,
        model.properties.inertia.yy,
        model.properties.inertia.zz,
      ])
        assert.ok(moment > 0, "principal inertia");

      assert.equal(shapes.length, model.parts.length);
      for (const part of model.parts) {
        const material: IAutoMovieMaterial | undefined = model.materials.find(
          (candidate: IAutoMovieMaterial): boolean => candidate.id === part.material,
        );
        assert.ok(material, part.id);
        assert.ok(nclose(material.baseColor.r, RED.r), part.id);
        assert.ok(nclose(material.baseColor.g, RED.g), part.id);
        assert.ok(nclose(material.baseColor.b, RED.b), part.id);
        assert.equal(model.convexCells.get(part.id)?.geometry, part.geometry);
        assert.ok(byId.has(part.id), part.id);
      }
      assertClosedSeams(byId);

      const clearances: readonly SegmentDistance[] = shapes.map(
        (shape: IAutoMoviePhysicalShape): SegmentDistance =>
          AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(
            IDENTITY,
          ),
      );
      for (const point of MOUTH_POINTS)
        assert.ok(
          separation(
            clearances,
            { ...point, y: -0.01 },
            { ...point, y: roof - 0.003 },
          ) > 0,
          "open rim and head cavity",
        );
      assert.ok(
        separation(
          clearances,
          { x: 0, y: height / 4, z: 0.001 },
          { x: width, y: height / 4, z: 0.001 },
        ) < 0,
        "side wall",
      );
      assert.ok(nclose(separation(clearances, { x: 0, y: roof, z: 0 }), 0));
      assert.ok(separation(clearances, { x: 0, y: roof + 0.003, z: 0 }) < 0);

      const hold: IAutoMovieAffordance = model.affordance("hold");
      const brace: IAutoMovieAffordance = model.affordance("brace");
      const wear: IAutoMovieAffordance = model.affordance("wear");
      assertSideGrip(hold, -1, height, clearances);
      assertSideGrip(brace, 1, height, clearances);
      assert.ok(
        vclose(brace.frame.translation, {
          ...hold.frame.translation,
          x: -hold.frame.translation.x,
        }),
      );
      assert.equal(wear.kind, "socket");
      assert.ok(vclose(wear.frame.translation, { x: 0, y: roof, z: 0 }));
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP),
          DOWN,
        ),
      );
    });
  }
});

function separation(
  clearances: readonly SegmentDistance[],
  from: IAutoMovieVector3,
  to: IAutoMovieVector3 = from,
): number {
  let nearest: number = Infinity;
  for (const clearance of clearances)
    nearest = Math.min(nearest, clearance(from, to));
  return nearest;
}

function assertSideGrip(
  site: IAutoMovieAffordance,
  sign: -1 | 1,
  height: number,
  clearances: readonly SegmentDistance[],
): void {
  const marker: IAutoMovieVector3 = site.frame.translation;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    site.frame.rotation,
    UP,
  );
  const fingers: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    site.frame.rotation,
    { x: 1, y: 0, z: 0 },
  );
  assert.equal(site.kind, "handle");
  assert.equal(site.grip, "power");
  assert.ok(
    site.aperture !== undefined && site.aperture > 0 && site.aperture < height,
  );
  assert.ok(sign * marker.x > 0 && nclose(marker.z, 0));
  assert.ok(marker.y > 0 && marker.y < height);
  assert.ok(sign * normal.x > 0 && nclose(normal.z, 0));
  assert.ok(fingers.y > 0 && -sign * fingers.x > 0);
  assert.ok(nclose(separation(clearances, marker), 0));
  const outside: IAutoMovieVector3 =
    AutoMovieEngineVector3.addScaled(marker, normal, 0.001);
  assert.ok(separation(clearances, outside) > 0);

  // The side grip lies on the seam at z = 0. Step off that seam to sample
  // the material a millimetre inside the wall.
  const inside: IAutoMovieVector3 =
    AutoMovieEngineVector3.addScaled(marker, normal, -0.001);
  assert.ok(separation(clearances, { ...inside, z: inside.z + 0.002 }) < 0);
}

function assertClosedSeams(
  named: ReadonlyMap<string, IAutoMoviePhysicalShape>,
): void {
  const cap: IAutoMoviePhysicalShape | undefined = named.get("shell");
  assert.ok(cap, "crown");
  for (let band: number = 0; band < 3; ++band)
    for (let sector: number = 0; sector < 12; ++sector) {
      const wall: IAutoMoviePhysicalShape | undefined = panel(band, sector);
      const next: IAutoMoviePhysicalShape | undefined = panel(
        band,
        (sector + 1) % 12,
      );
      const above: IAutoMoviePhysicalShape | undefined =
        band === 2 ? cap : panel(band + 1, sector);
      assert.ok(wall, `wall ${band}/${sector}`);
      assert.ok(next, `neighbor of ${wall.id}`);
      assert.ok(above, `panel above ${wall.id}`);
      for (const neighbor of [next, above])
        assert.ok(
          nclose(
            AutoMovieEnginePhysics.preparePhysicalShapePairDistance(wall, neighbor)(
              IDENTITY,
              IDENTITY,
            ),
            0,
          ),
          `seam of ${wall.id} and ${neighbor.id}`,
        );
    }
  function panel(
    band: number,
    sector: number,
  ): IAutoMoviePhysicalShape | undefined {
    return named.get(`shell-wall-${band}-${sector}`);
  }
}
