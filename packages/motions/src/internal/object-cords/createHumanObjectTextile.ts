import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSoftBody,
  AutoMovieEngineSoftMaxParticles,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSoftAnchor,
  IAutoMovieSoftBodyDomain,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Lower one model's published material to the performance solver's lattice. */
export function createHumanObjectTextile(
  prop: IAutoMovieMotionHumanProp,
  record: unknown,
  options: AutoMovieMotionHumanObject.ITextile,
): IAutoMovieResult<
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionError | IAutoMovieConstraintError,
  null
> {
  const { columns, rows, staff }: AutoMovieMotionHumanObject.ITextile = options;
  if (!isMaterialRecord(record))
    return {
      success: false,
      value: null,
      errors: [finding("textile.record", record, "The model has no published cloth or cord material record.")],
    };
  const material: IPanel | ILine = record;
  const errors: IAutoMovieMotionError[] = [];
  const minimumColumns: number = material.kind === "cloth" ? 2 : 1;
  if (!Number.isInteger(columns) || columns < minimumColumns ||
      (material.kind === "cord" && columns !== 1))
    errors.push(finding("textile.columns", columns,
      material.kind === "cord" ? "A cord needs one column." : "A cloth panel needs at least two whole columns."));
  if (!Number.isInteger(rows) || rows < (material.kind === "cloth" ? 2 : 3))
    errors.push(finding("textile.rows", rows,
      material.kind === "cord" ? "A cord needs at least three whole rows." : "A cloth panel needs at least two whole rows."));
  if (columns * rows > AutoMovieEngineSoftMaxParticles)
    errors.push(finding("textile.lattice", columns * rows,
      `The lattice exceeds the engine limit of ${AutoMovieEngineSoftMaxParticles} particles.`));
  const hoist: IPanel["hoist"] = material.kind === "cloth" ? material.hoist : null;
  if ((hoist === null) !== (staff === undefined) || staff === prop.subject || staff === "")
    errors.push(finding("textile.staff", staff,
      "Name one separate rigid staff for a flag and omit it for a loose textile."));
  if (prop.fixed || prop.motion !== undefined)
    errors.push(finding("textile.placement", prop.subject,
      "Stage the textile through material anchors and grips."));
  if (errors.length !== 0) return { success: false, value: null, errors };

  const pointAt: (u: number, v: number) => IAutoMovieVector3 = preparePattern(material);
  const totalMass: number = material.kind === "cloth"
    ? material.arealMass * material.width * material.length
    : material.linearMass * AutoMovieEngineVector3.distance(material.ends.from, material.ends.to);
  const anchors: IAutoMovieSoftAnchor[] = [...(options.anchors ?? [])];
  const rest: number[] = [];
  const mass: number[] = [];
  const columnShares: number[] = Array.from({ length: columns }, (_, column): number =>
    columns === 1 ? 1 : sampleShare(column, columns));
  const width: number = Math.max(1, columns - 1);
  const length: number = rows - 1;
  for (let row: number = 0; row < rows; ++row) {
    const rowShare: number = sampleShare(row, rows);
    const v: number = row / length;
    for (let column: number = 0; column < columns; ++column) {
      const point: IAutoMovieVector3 = pointAt(column / width, v);
      rest.push(point.x, point.y, point.z);
      mass.push(totalMass * rowShare * columnShares[column]!);
    }
  }
  if (hoist !== null && staff !== undefined) {
    const sew: (share: number) => IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(hoist.to, hoist.from);
    for (let column: number = 0; column < columns; ++column)
      anchors.push({
        id: `hoist-${column}`,
        particle: column,
        position: null,
        binding: {
          kind: "node",
          node: staff,
          offset: sew(column / width),
        },
      });
  }
  const soft: IAutoMovieSoftBodyDomain = {
    version: 1,
    id: prop.subject,
    units: "meter",
    lattice: { columns, rows },
    solver: options.solver,
    rest,
    mass,
    anchors,
    states: [],
    colliders: [...(options.colliders ?? [])],
    wind: null,
    selfCollision: true,
    contact: {
      thickness: (material.kind === "cloth" ? material.thickness : material.diameter) / 2,
      friction: options.friction,
    },
    tethers: material.kind === "cord" ? { distance: "geodesic", stretch: 1 } : null,
  };
  const admission: ReturnType<typeof AutoMovieEngineSoftBody.validateSoftBodyDomain> =
    AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain: soft });
  if (!admission.success)
    return {
      ...admission,
      errors: admission.errors.map((error): IAutoMovieConstraintError => ({
        ...error,
        location: {
          ...error.location,
          subject: error.location?.subject ?? prop.subject,
          point: error.location?.point ?? prop.frame.position,
        },
      })),
    };
  return {
    success: true,
    ...(admission.warnings === undefined ? {} : { warnings: admission.warnings }),
    value: {
      subject: prop.subject,
      frame: prop.frame,
      points: prop.points,
      ...(prop.affordances === undefined ? {} : { affordances: prop.affordances }),
      soft,
    },
  };

  /** A sample's share of a uniformly loaded span under trapezoidal quadrature. */
  function sampleShare(index: number, count: number): number {
    return (index === 0 || index === count - 1 ? 0.5 : 1) / (count - 1);
  }

  /** Bind the cloth or cord's flat pattern to the placed world frame. */
  function preparePattern(material: IPanel | ILine): (u: number, v: number) => IAutoMovieVector3 {
    if (material.kind === "cord") {
      const world: (point: IAutoMovieVector3) => IAutoMovieVector3 =
        AutoMovieEngineRigidTransform.preparePoint(prop.frame);
      const along: (share: number) => IAutoMovieVector3 =
        AutoMovieEngineVector3.prepareLerp(world(material.ends.from), world(material.ends.to));
      return (_u, v): IAutoMovieVector3 => along(v);
    }
    const panel: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(prop.frame)({
      position: material.panel.translation,
      rotation: material.panel.rotation,
    });
    const point: (position: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(panel);
    const { width, length }: IPanel = material;
    return (u, v): IAutoMovieVector3 => point({ x: (u - 0.5) * width, y: 0, z: (v - 0.5) * length });
  }

  /** Locate the authored textile finding at its staged root. */
  function finding(axis: string, value: unknown, reason: string): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "parameter",
      performer: prop.subject,
      axis,
      value,
      reason,
      fix: "stage the textile with an admitted model, discretization and material boundary",
    }, undefined, prop.frame.position);
  }
}

/** The published material of a cloth panel. */
interface IPanel {
  kind: "cloth";
  panel: IAutoMovieTransform;
  width: number;
  length: number;
  arealMass: number;
  thickness: number;
  hoist: IMaterialEndpoints | null;
}

/** The published material of a cord. */
interface ILine {
  kind: "cord";
  ends: IMaterialEndpoints;
  linearMass: number;
  diameter: number;
}

/** The two ends of a cord or a sewn edge. */
interface IMaterialEndpoints {
  readonly from: IAutoMovieVector3;
  readonly to: IAutoMovieVector3;
}

function isMaterialRecord(value: unknown): value is IPanel | ILine {
  if (!isRecord(value)) return false;
  if (value.kind === "cord")
    return isEndpoints(value.ends) &&
      Number.isFinite(value.linearMass) && Number.isFinite(value.diameter);
  return value.kind === "cloth" &&
    isTransform(value.panel) &&
    Number.isFinite(value.width) && Number.isFinite(value.length) &&
    Number.isFinite(value.arealMass) && Number.isFinite(value.thickness) &&
    (value.hoist === null || isEndpoints(value.hoist));
}

function isEndpoints(value: unknown): value is IMaterialEndpoints {
  return isRecord(value) && isPoint(value.from) && isPoint(value.to);
}

function isTransform(value: unknown): value is IAutoMovieTransform {
  return isRecord(value) && isPoint(value.translation) &&
    isRotation(value.rotation) && isPoint(value.scale);
}

function isRotation(value: unknown): value is IAutoMovieQuaternion {
  return isRecord(value) && isPoint(value) && Number.isFinite(value.w);
}

function isPoint(value: unknown): value is IAutoMovieVector3 {
  return isRecord(value) &&
    Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.z);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}
