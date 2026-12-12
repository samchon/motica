import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeEscalator } from "../../architecture/AutoMovieArchetypeEscalator";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { ESCALATOR_BANDS } from "./ESCALATOR_BANDS";
import { ESCALATOR_LANDING } from "./ESCALATOR_LANDING";
import { ESCALATOR_PLATE } from "./ESCALATOR_PLATE";
import { ESCALATOR_RAIL_OFFSET } from "./ESCALATOR_RAIL_OFFSET";
import { ESCALATOR_UNITS } from "./ESCALATOR_UNITS";
import { profileEscalatorArchetype } from "./profileEscalatorArchetype";
import { stationEscalatorArchetype } from "./stationEscalatorArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * An escalator between two floors: a lower landing at `y = 0` before the lower
 * comb, horizontal steps, a lower transition curve, the inclined run, an upper
 * transition curve, horizontal steps and the upper comb with its landing at `y
 * = rise`.
 */
export function createEscalatorArchetype(
  params: AutoMovieArchetypeEscalator.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeEscalator.Affordance,
  AutoMovieArchetypeEscalator.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeEscalator.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "escalator",
      ESCALATOR_UNITS,
      seed,
      params,
      errors,
    );
  const {
    rise,
    width,
    handrail,
    mass,
  }: Record<AutoMovieArchetypeEscalator.Drawn, number> =
    draw.dimensions(ESCALATOR_BANDS);
  const incline: AutoMovieArchetypeEscalator.Incline = params.incline ?? 30;
  const speed: AutoMovieArchetypeEscalator.Speed = params.speed ?? 0.5;
  const inclines: readonly number[] = [27.3, 30, 35];
  const speeds: readonly number[] = [0.5, 0.65, 0.75];
  if (!inclines.includes(incline))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "escalator",
      axis: "incline",
      value: incline,
      feasible: { kind: "alternatives", values: inclines.map(String) },
      reason: "the escalator has no profile at this inclination",
      fix: "choose one of the listed inclinations in degrees",
    }));
  const speedAdmitted: boolean = speeds.includes(speed);
  if (!speedAdmitted)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "escalator",
      axis: "speed",
      value: speed,
      feasible: { kind: "alternatives", values: speeds.map(String) },
      reason: "the escalator has no profile at this nominal speed",
      fix: "choose one of the listed speeds in metres per second",
    }));
  if (incline === 35 && (rise > 6 || (speedAdmitted && speed > 0.5)))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "escalator",
      axis: "incline",
      value: incline,
      feasible: { kind: "alternatives", values: ["27.3", "30"] },
      reason: "EN 115-1 allows 35 degrees only up to a 6 m rise at 0.5 m/s",
      fix: "choose 30 degrees, or a rise of at most 6 m at 0.5 m/s",
    }));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);

  // EN 115-1 as KONE 5.7 and 5.9 state it: two horizontal steps and 1.0 m
  // radii at 0.5 m/s up to a 6 m rise, three steps and a 1.5 m upper radius
  // up to 0.65 m/s or above a 6 m rise, four steps and 2.6 m and 2.0 m radii
  // above 0.65 m/s.
  const dimensions: Record<AutoMovieArchetypeEscalator.Dimension, number> = {
    rise,
    width,
    handrail,
    mass,
    incline: draw.derive("incline", incline),
    speed: draw.derive("speed", speed),
    level: draw.derive(
      "level",
      speed > 0.65 ? 4 : speed > 0.5 || rise > 6 ? 3 : 2,
    ),
    upperRadius: draw.derive(
      "upperRadius",
      speed > 0.65 ? 2.6 : speed > 0.5 ? 1.5 : 1,
    ),
    lowerRadius: draw.derive("lowerRadius", speed > 0.65 ? 2 : 1),
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeEscalator.Affordance,
    AutoMovieArchetypeEscalator.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "escalator",
    material: "steel",
    draw,
  });
  const admission = profileEscalatorArchetype({ dimensions });
  if (!admission.success) return admission;
  const profile: AutoMovieArchetypeEscalator.IProfile = admission.value;
  const top: IAutoMovieVector3 = stationEscalatorArchetype(
    profile,
    profile.length,
  );
  const lowerRun: IAutoMovieVector3 = stationEscalatorArchetype(
    profile,
    profile.flat,
  );
  const upperRun: IAutoMovieVector3 = stationEscalatorArchetype(
    profile,
    profile.length - profile.flat,
  );

  // Fixed landings before each comb and the step band's coarse top surface.
  builder.box(
    "lowerLanding",
    AutoMovieEngineVector3.create(
      width + 2 * ESCALATOR_RAIL_OFFSET,
      ESCALATOR_PLATE,
      ESCALATOR_LANDING,
    ),
    AutoMovieEngineVector3.create(
      0,
      -ESCALATOR_PLATE / 2,
      -ESCALATOR_LANDING / 2,
    ),
    { color: "#8a8f96" },
  );
  builder.box(
    "upperLanding",
    AutoMovieEngineVector3.create(
      width + 2 * ESCALATOR_RAIL_OFFSET,
      ESCALATOR_PLATE,
      ESCALATOR_LANDING,
    ),
    AutoMovieEngineVector3.create(
      0,
      rise - ESCALATOR_PLATE / 2,
      top.z + ESCALATOR_LANDING / 2,
    ),
    { color: "#8a8f96" },
  );
  const ends: readonly IAutoMovieVector3[] = [
    { x: 0, y: 0, z: 0 },
    lowerRun,
    upperRun,
    top,
  ];
  const names: readonly string[] = ["lower", "incline", "upper"];
  for (const [index, name] of names.entries()) {
    const from: IAutoMovieVector3 = ends[index]!;
    const to: IAutoMovieVector3 = ends[index + 1]!;
    const id: string = `${name}Steps`;
    const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(to, from);
    const slope: number =
      Math.atan2(span.y, span.z) / AutoMovieEngineQuaternion.DEG2RAD;
    builder.box(
      id,
      AutoMovieEngineVector3.create(
        width,
        ESCALATOR_PLATE,
        AutoMovieEngineVector3.length(span),
      ),
      AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(from, to),
          0.5,
        ),
        {
          x: 0,
          y: -ESCALATOR_PLATE / 2,
          z: 0,
        },
      ),
      {
        color: "#4b5058",
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
          x: 1,
          y: 0,
          z: 0,
        })(-slope),
      },
    );
    for (const side of [-1, 1] as const)
      builder.rod(
        `${side < 0 ? "right" : "left"}${name}Rail`,
        0.04,
        {
          ...from,
          x: side * (width / 2 + ESCALATOR_RAIL_OFFSET),
          y: from.y + handrail,
        },
        {
          ...to,
          x: side * (width / 2 + ESCALATOR_RAIL_OFFSET),
          y: to.y + handrail,
        },
        { color: "#111111" },
      );
  }

  builder.affordance({
    id: "lowerLanding",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, -ESCALATOR_LANDING / 2),
    ),
    extent: null,
    width,
    depth: ESCALATOR_LANDING,
  });
  builder.affordance({
    id: "upperLanding",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, rise, top.z + ESCALATOR_LANDING / 2),
    ),
    extent: null,
    width,
    depth: ESCALATOR_LANDING,
  });
  for (const side of [-1, 1] as const)
    builder.affordance({
      id: side < 0 ? "rightHandrail" : "leftHandrail",
      kind: "handle",
      symmetry: "round",
      grip: "power",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          side * (width / 2 + ESCALATOR_RAIL_OFFSET),
          handrail,
          profile.flat / 2,
        ),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      length: profile.flat,
      aperture: 0.08,
    });
  return { success: true, value: builder.build(mass) };
}
