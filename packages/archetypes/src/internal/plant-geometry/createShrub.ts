import {
  AutoMovieEngineGeometry,
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMesh,
  IAutoMoviePhysicalHullFaces,
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeShrub } from "../../nature/AutoMovieArchetypeShrub";
import { SHRUB_BANDS } from "./SHRUB_BANDS";
import { SHRUB_UNITS } from "./SHRUB_UNITS";
import { addStemHinge } from "./addStemHinge";

/** Build the rounded shrub on its main stems. */
export function createShrub(
  params: AutoMovieArchetypeShrub.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShrub.Affordance,
  AutoMovieArchetypeShrub.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeShrub.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeShrub.Dimension>(
      "shrub",
      SHRUB_UNITS,
      seed,
      params,
      errors,
    );
  const d: Readonly<Record<AutoMovieArchetypeShrub.Dimension, number>> =
    draw.dimensions(SHRUB_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const { height, width } = d;

  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeShrub.Affordance,
    AutoMovieArchetypeShrub.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "shrub",
    draw,
  });

  // Each rigid sector supplies its stem's mass and collider. One connected
  // skin follows all three stems so bending never exposes a sector's cut face.
  const base: number = CROWN_BASE * height;
  const middle: number = (base + height) / 2;
  const across: number = width / 2;
  const up: number = (height - base) / 2;
  const sector: number = (2 * Math.PI) / STEMS;
  const surface: IAutoMovieVector3[] = [
    AutoMovieEngineVector3.create(0, base, 0),
    AutoMovieEngineVector3.create(0, height, 0),
  ];
  const joints: string[] = [];
  const bearings: IAutoMovieVector3[] = [];
  for (let k: number = 0; k < STEMS; k++) {
    const from: number = k * sector;
    const points: IAutoMovieVector3[] = [
      AutoMovieEngineVector3.create(0, middle - up, 0),
      AutoMovieEngineVector3.create(0, middle + up, 0),
    ];
    for (let i: number = 1; i < LATITUDES; i++) {
      const polar: number = (Math.PI * i) / LATITUDES;
      points.push(AutoMovieEngineVector3.create(0, middle - up * Math.cos(polar), 0));
      for (let j: number = 0; j <= LONGITUDES; j++) {
        const turn: number = from + (sector * j) / LONGITUDES;
        const point: IAutoMovieVector3 = AutoMovieEngineVector3.create(
          across * Math.sin(polar) * Math.sin(turn),
          middle - up * Math.cos(polar),
          across * Math.sin(polar) * Math.cos(turn),
        );
        points.push(point);
        if (j < LONGITUDES) surface.push(point);
      }
    }
    const crown: string = `crown-${k}`;
    builder.convex(crown, points, undefined, { color: FOLIAGE, opacity: 0 });

    const bearing: number = from + sector / 2;
    const axis: IAutoMovieVector3 = {
      x: Math.sin(bearing),
      y: 0,
      z: Math.cos(bearing),
    };
    const foot: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      STEM_SPREAD * across * axis.x,
      0,
      STEM_SPREAD * across * axis.z,
    );
    const heart: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      HEART * across * axis.x,
      middle,
      HEART * across * axis.z,
    );
    builder.rod(`stem-${k}`, STEM_RADIUS * width, foot, heart, { color: BARK });
    addStemHinge(builder, `stem${k}`, foot, heart, [`stem-${k}`, crown]);
    joints.push(crown);
    bearings.push(axis);
  }

  const hull: IAutoMoviePhysicalHullFaces.IHull =
    AutoMovieEnginePhysicalHullFaces.build(surface);
  const mesh: IAutoMovieMesh = AutoMovieEngineGeometry.buildPolyhedron(
    hull.faces.map((face: IAutoMoviePhysicalHullFaces.IFace): readonly IAutoMovieVector3[] => face.loop),
  );
  const indices: number[] = [];
  const weights: number[] = [];
  for (let i: number = 0; i < mesh.positions.length; i += 3) {
    const x: number = mesh.positions[i]! / across;
    const z: number = mesh.positions[i + 2]! / across;
    // The crown's projected disk is the incircle of the equilateral triangle
    // with vertices at twice its radius along the three stem bearings.
    const shares: number[] = bearings.map(
      (axis: IAutoMovieVector3): number => Math.max(0, 1 + x * axis.x + z * axis.z),
    );
    const sum: number = shares[0]! + shares[1]! + shares[2]!;
    indices.push(0, 1, 2, 0);
    weights.push(shares[0]! / sum, shares[1]! / sum, shares[2]! / sum, 0);
  }
  builder.partSkin(
    "crown",
    mesh,
    { joints, boneIndices: indices, weights },
    { color: FOLIAGE },
  );
  return { success: true, value: builder.build(d.mass) };
}

/** The main stems, each carrying one sector of the crown. */
const STEMS: number = 3;

/** The crown's ellipsoid, sampled in latitudes from pole to pole. */
const LATITUDES: number = 6;

/** Each sector's longitudes, edge to edge. */
const LONGITUDES: number = 6;

/**
 * Shares, provisional, read off a boxwood's dense, rounded outline: the
 * crown's base as a share of the height, a stem's foot and its sector's heart
 * as shares of the half-width out from the middle, and a stem's radius as a
 * share of the width.
 */
const CROWN_BASE: number = 0.08;

/** See `CROWN_BASE`. */
const STEM_SPREAD: number = 0.06;

/** See `CROWN_BASE`. */
const HEART: number = 0.4;

/** See `CROWN_BASE`. */
const STEM_RADIUS: number = 0.01;

/** Colours: boxwood's dark green foliage and grey-brown bark. */
const FOLIAGE: string = "#2f5a2a";

/** See `FOLIAGE`. */
const BARK: string = "#6b5a3e";
