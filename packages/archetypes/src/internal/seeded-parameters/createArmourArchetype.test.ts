import assert from "node:assert/strict";
import { AutoMovieEnginePhysicalHullFaces, AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieBodyMeasure, IAutoMoviePhysicalShape, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeDensity } from "../../core/AutoMovieArchetypeDensity";
import { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { ARMOUR_PROFILE_TORSO } from "../costume-fittings/ARMOUR_PROFILE_TORSO";
import { ARMOUR_RECORDS } from "../test/archetypes/ARMOUR_RECORDS";
import { armourActual } from "../test/archetypes/armourActual";
import { armourJointObservation } from "../test/archetypes/armourJointObservation";
import { requireTestArmour } from "../test/archetypes/requireTestArmour";

const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const POSE: IAutoMovieRigidTransform = { position: ORIGIN, rotation: { x: 0, y: 0, z: 0, w: 1 } };

/** Plate band ends, metres. */
const PLATE: readonly [number, number] = [0.0015, 0.003];

/** The positional precision of an emitted joint. */
const JOINT: number = 1e-12;

type Cells = ReadonlyMap<string, readonly IAutoMovieVector3[]>;

function refusedOn(params: AutoMovieArchetypeArmour.IParams, axis: string): void {
  const result: ReturnType<typeof AutoMovieArchetypeArmour.create> =
    AutoMovieArchetypeArmour.create(params);
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map(({ path }): string => path), [`$input.${axis}`]);
}

/** The clearance of a segment against the actual convex cells, without an aggregate cavity-filling hull. */
function clearance(shapes: readonly IAutoMoviePhysicalShape[], a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.min(...shapes.map((shape) => AutoMovieEnginePhysics.preparePhysicalShapeNearest(shape)(POSE, a, b).distance));
}

/** A connected wall interface has four actual shared corners and nonzero area. */
function assertJoined(label: string, first: readonly IAutoMovieVector3[], second: readonly IAutoMovieVector3[]): void {
  const contact = armourJointObservation.shared(first, second, JOINT);
  assert.ok(contact.count >= 4 && contact.area > 0, `${label} has no positive shared wall face`);
}

/** Opposite hull planes expose the exact fitted or at least the unfitted gauge. */
function wallGauge(label: string, points: readonly IAutoMovieVector3[], thickness: number, fitted: boolean): number {
  const gauge: number = armourJointObservation.gauge(points, JOINT);
  assert.ok(gauge >= thickness - JOINT, `${label} thinner than its gauge`);
  if (fitted) assert.ok(Math.abs(gauge - thickness) <= JOINT, `${label} off its fitted gauge`);
  return gauge;
}

/** Every bowl's row and sector joints and its gauge, observed from its actual cells. */
function assertBowlCourse(label: string, cells: Cells, thickness: number, fitted: boolean): void {
  const sectors: number = 1 + Math.max(...[...cells.keys()].filter((id) => id.startsWith("bowl-")).map((id) => Number(id.split("-")[2])));
  let gauge: number = Infinity;
  let rows: number = 0;
  let arcs: number = 0;
  for (const [id, points] of cells) {
    if (!id.startsWith("bowl-")) continue;
    const [, row, sector] = id.split("-").map(Number) as [number, number, number];
    const nextRow = cells.get(`bowl-${row + 1}-${sector}`);
    const nextSector = cells.get(`bowl-${row}-${(sector + 1) % sectors}`);
    if (nextRow !== undefined) {
      rows++;
      assertJoined(`${label} ${id} row`, points, nextRow);
    }
    if (nextSector !== undefined) {
      arcs++;
      assertJoined(`${label} ${id} sector`, points, nextSector);
    }
    gauge = Math.min(gauge, wallGauge(`${label} ${id}`, points, thickness, fitted));
  }
  assert.ok(Math.abs(gauge - thickness) <= JOINT, `${label} lost its bowl's minimum gauge`);
  assert.ok(rows > 0 && arcs > 0, `${label} has no row or sector contact`);
}

describe("createArmourArchetype", (): void => {
  test("gives every record mesh walls, one positive hull per part, an empty centre and its openings", (): void => {
    const EPSILON: number = 1e-9;
    for (const kind of AutoMovieArchetypeArmour.KINDS)
      for (const [model, [heightCm, widthCm, depthCm, grams]] of Object.entries(ARMOUR_RECORDS[kind]!)) {
        // The pair comes from the kind's own record, which the variant types follow.
        const piece = requireTestArmour({ kind, model } as AutoMovieArchetypeArmour.IParams);
        const shapes: IAutoMoviePhysicalShape[] = piece.shapes();
        const height: number = heightCm / 100;
        const width: number = widthCm / 100;
        const depth: number = depthCm / 100;
        const label: string = `${kind} ${model}`;
        const clear = (a: IAutoMovieVector3, b: IAutoMovieVector3): number => clearance(shapes, a, b);

        const ids: Set<string> = new Set(shapes.map(({ id }) => id));
        assert.ok(piece.parts.length > 1 && shapes.length === piece.parts.length, `${label} walls`);
        assert.ok(piece.parts.every((part) => part.geometry.type === "mesh" && ids.has(part.id)), `${label} mesh and hull per part`);
        let volume: number = 0;
        for (const shape of shapes) {
          assert.ok(shape.kind === "hull", `${label} ${shape.id} is a primitive proxy`);
          const cell: number = AutoMovieEnginePhysics.hullMass(shape.points).volume;
          assert.ok(cell > 0, `${label} ${shape.id} volume`);
          volume += cell;
        }
        assert.ok(armourActual.distance(piece, ORIGIN) > EPSILON, `${label} fills its centre`);

        if (kind.endsWith("Helmet")) {
          assert.ok(clear(ORIGIN, { x: 0, y: -height, z: 0 }) > EPSILON, `${label} closes its neck`);
          if (kind !== "brimmedHelmet") {
            // The close helmet and the associated-visored sallet keep their surviving visor; no missing visor is rebuilt.
            const visored: boolean = model === "met26508" || model === "met25388";
            const front: number = clear({ x: 0, y: -height / 3, z: 0 }, { x: 0, y: -height / 3, z: depth });
            assert.equal(front > EPSILON, !visored, `${label} face coverage`);
          }
        } else if (kind === "cuirass" || kind === "mail") {
          assert.ok(clear({ x: 0, y: -height, z: 0 }, { x: 0, y: height, z: 0 }) > EPSILON, `${label} neck to hem`);
          assert.ok(clear({ x: -width, y: height / 3, z: 0 }, { x: width, y: height / 3, z: 0 }) > EPSILON, `${label} arm openings`);
          if (kind === "mail") {
            // One rigid shell on the chest covers the torso only, its breadth a share of the record's spread.
            const reach: number = Math.max(
              ...shapes.flatMap((shape) => (shape.kind === "hull" ? shape.points.map((p) => Math.abs(p.x)) : [])),
            );
            assert.ok(Math.abs(reach - (width * ARMOUR_PROFILE_TORSO.breadthShare) / 2) <= EPSILON, `${label} torso only`);
            // A uniform-wall proxy at the steel preset, not measured historical wire.
            assert.ok(Math.abs(volume * AutoMovieArchetypeDensity.STEEL - grams / 1000) <= EPSILON, `${label} museum mass`);
          }
        } else if (kind === "gauntlet") {
          assert.ok(piece.parts.some(({ id }) => id.startsWith("thumb")), `${label} thumb`);
          // The cuff is up the arm, +Y; the mitten closes at the fingertips, -Y.
          assert.ok(!(clear({ x: 0, y: -height / 3, z: 0 }, { x: 0, y: -height, z: 0 }) > EPSILON), `${label} mitten tip`);
          assert.ok(clear({ x: 0, y: height / 3, z: 0 }, { x: 0, y: height, z: 0 }) > EPSILON, `${label} open cuff`);
        } else assert.ok(clear({ x: 0, y: -height, z: 0 }, { x: 0, y: height, z: 0 }) > EPSILON, `${label} limb course`);
      }
  });

  test("gives each producer call its own geometry", (): void => {
    const first = requireTestArmour({ kind: "openHelmet" });
    const geometry = first.parts[0]!.geometry;
    assert.ok(geometry.type === "mesh");
    const original: number = geometry.mesh.positions[0]!;
    geometry.mesh.positions[0] = original + 1;
    const next = requireTestArmour({ kind: "openHelmet" }).parts[0]!.geometry;
    assert.ok(next.type === "mesh");
    assert.equal(next.mesh.positions[0], original);
  });

  test("joins helmet bowl rows and sectors at their gauge around the padded head cavity", (): void => {
    const PAD: number = 0.75 * 0.0254;
    // The 0.3 m radius exposes face-dependent rescaling that once kept each wall's gauge but opened gaps.
    for (const headRadius of [undefined, 0.1, 0.3])
      for (const helmet of [
        { kind: "openHelmet", model: "met26453" },
        { kind: "openHelmet", model: "met25388" },
        { kind: "closedHelmet", model: "met23232" },
        { kind: "closedHelmet", model: "met26508" },
      ] satisfies AutoMovieArchetypeArmour.IParams[])
        for (const thickness of PLATE) {
          const piece = requireTestArmour({ ...helmet, ...(headRadius === undefined ? {} : { measure: { headRadius } }), thickness });
          const cells: Cells = armourJointObservation.cells(piece);
          const label: string = `${helmet.model} ${headRadius} ${thickness}`;
          assertBowlCourse(label, cells, thickness, headRadius !== undefined);
          if (headRadius !== undefined)
            for (const [id, corners] of cells) {
              const inner: number = Math.min(...AutoMovieEnginePhysicalHullFaces.build(corners).faces.map((face) => face.offset));
              assert.ok(Math.abs(inner + headRadius + PAD) <= JOINT, `${label} ${id} cavity`);
            }
        }
  });

  test("joins each brim to its bowl base, refusing a padded bowl that cannot reach the rim", (): void => {
    const measures: readonly (Partial<IAutoMovieBodyMeasure> | undefined)[] = [undefined, { headRadius: 0.1 }];
    for (const model of ["met26512", "met21972"] as const) {
      for (const measure of measures)
        for (const thickness of PLATE) {
          const cells: Cells = armourJointObservation.cells(requireTestArmour({ kind: "brimmedHelmet", model, measure, thickness }));
          const label: string = `${model} ${measure?.headRadius} ${thickness}`;
          assertBowlCourse(label, cells, thickness, measure !== undefined);
          let contacts: number = 0;
          for (const [id, brim] of cells) {
            if (!id.startsWith("brim-")) continue;
            const bowl = cells.get("bowl-0-" + id.slice("brim-".length));
            assert.ok(bowl !== undefined, `${label} ${id} has no bowl base`);
            contacts++;
            const top: number = Math.max(...brim.map(({ y }) => y));
            const base: number = Math.min(...bowl.map(({ y }) => y));
            assert.ok(Math.abs(top - base) <= JOINT, `${label} ${id} course`);
            assert.ok(armourJointObservation.shared(brim, bowl, JOINT).count >= 2, `${label} ${id} shared edge`);
            assert.ok(armourJointObservation.overlap(brim, bowl, top, JOINT) > 0, `${label} ${id} joint area`);
          }
          assert.ok(contacts > 0, `${label} brim joints`);
        }
      refusedOn(
        { kind: "brimmedHelmet", model, measure: { headRadius: 0.148 }, thickness: PLATE[0] },
        "measure",
      );
    }
  });

  test("joins every limb guard sector at its gauge and keeps its axial length", (): void => {
    const fit: Partial<IAutoMovieBodyMeasure> = { forearmRadius: 0.05, forearm: 0.22, shankRadius: 0.07, shank: 0.37, hand: 0.19 };
    for (const limb of [
      { kind: "gauntlet", model: "met23255", length: 0.294 },
      { kind: "gauntlet", model: "met23256", length: 0.21 },
      { kind: "gauntlet", model: "met23199", length: 0.267 },
      { kind: "vambrace", model: "met24896", length: 0.21 },
      { kind: "vambrace", model: "met35850", length: 0.461 },
      { kind: "greave", model: "met22970", length: 0.353 },
      { kind: "greave", model: "met22276", length: 0.383 },
    ] satisfies (AutoMovieArchetypeArmour.IParams & { length: number })[])
      for (const fitted of [false, true])
        for (const thickness of PLATE) {
          const piece = requireTestArmour({ ...limb, thickness, ...(fitted ? { measure: fit } : {}) });
          const prefix: string = limb.kind === "gauntlet" ? "cuff-" : "guard-";
          const course = [...armourJointObservation.cells(piece)].filter(([id]) => id.startsWith(prefix)).map(([, points]) => points);
          const label: string = `${limb.model} ${fitted} ${thickness}`;
          assert.ok(course.length > 0, `${label} course`);
          let gauge: number = Infinity;
          course.forEach((points, index) => {
            assertJoined(`${label} ${index}`, points, course[(index + 1) % course.length]!);
            gauge = Math.min(gauge, wallGauge(`${label} ${index}`, points, thickness, fitted));
          });
          assert.ok(Math.abs(gauge - thickness) <= JOINT, `${label} minimum gauge`);
          if (limb.kind !== "gauntlet") {
            const ys: number[] = course.flatMap((points) => points.map(({ y }) => y));
            const length: number = fitted ? (limb.kind === "greave" ? 0.37 : 0.22) : limb.length;
            assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - length) <= JOINT, `${label} axial length`);
          }
        }
  });

  test("refuses unusable fit measurements at their field and ignores unused ones", (): void => {
    refusedOn({ kind: "mail", measure: { chestBreadth: 3, chestDepth: 0.2 } }, "measure");
    for (const headRadius of [0, -0.1])
      refusedOn({ kind: "openHelmet", measure: { headRadius } }, "measure.headRadius");
    refusedOn({ kind: "vambrace", measure: { forearmRadius: 0.05 } }, "measure.forearm");
    assert.equal(requireTestArmour({ kind: "openHelmet", measure: { headRadius: 0.1, shankRadius: 0 } }).affordance("wear").kind, "socket");
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification A catalogue-owned mass, unsupported pad, out-of-band thickness, two invalid chest measurements and inverted torso heights all reach the same public failure. The worker transfer preserves every error's fields.
   * @evidence contracts/development/testing.md#independent-expectations The Met catalogue sets cuirass mass, the cuirass has no padding, and the steel plate band excludes 0.1 m. The two nonpositive measures and lower shoulder height separately prevent fit.
   */
  test("reports independent catalogue, band and body fit errors for one construction", (): void => {
    const result: ReturnType<typeof AutoMovieArchetypeArmour.create> =
      AutoMovieArchetypeArmour.create({
        kind: "cuirass",
        mass: 2,
        thickness: 0.1,
        pad: 0.02,
        measure: {
          chestBreadth: 0,
          chestDepth: -0.3,
          shoulderHeight: 1,
          waistHeight: 1.05,
        },
      });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(structuredClone(result), result);
    assert.deepEqual(
      result.errors.map(({ domain, kind, severity, path, feasible }) =>
        [domain, kind, severity, path, feasible?.kind ?? null],
      ),
      [
        ["archetype", "parameter", "error", "$input.mass", "alternatives"],
        ["archetype", "parameter", "error", "$input.pad", "alternatives"],
        ["archetype", "parameter", "error", "$input.thickness", "range"],
        ["archetype", "parameter", "error", "$input.measure.chestBreadth", null],
        ["archetype", "parameter", "error", "$input.measure.chestDepth", null],
        ["archetype", "parameter", "error", "$input.measure.shoulderHeight", null],
      ],
    );
  });
});
