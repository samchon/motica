import type {
  IAutoMovieConstraintError,
  IAutoMovieConstraintValidation,
  IAutoMovieGeometryError,
  IAutoMovieLowerServiceNetwork,
  IAutoMovieMesh,
  IAutoMovieModel,
  IAutoMovieServiceSegment,
  IAutoMovieStageSetPiece,
} from "@automovie/interface";

import { prepareMeshSweep } from "../mesh-sweep/prepareMeshSweep";
import { validateWetZones } from "../service-drainage/validateWetZones";
import {
  validateServiceNetwork,
} from "../service-network/validateServiceNetwork";
import { DEFAULT_SIDES } from "./DEFAULT_SIDES";
import { across } from "./across";
import { section } from "./section";

/** Lower admitted service runs to their staged geometries. */
export function lowerServiceNetwork(
  props: IAutoMovieLowerServiceNetwork.IProps,
): IAutoMovieLowerServiceNetwork.IResult {
  const { network, environment }: typeof props = props;
  const sides: number = props.sides ?? DEFAULT_SIDES;
  const errors: (IAutoMovieConstraintError | IAutoMovieGeometryError)[] = [];
  if (
    sides < 3 ||
    sides > Number.MAX_SAFE_INTEGER ||
    Math.floor(sides) !== sides
  )
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      path: "$input.sides",
      value: sides,
      expected: "A safe integer of at least 3 sides",
      reason: `A swept service run needs at least 3 sides, but ${sides} was requested`,
      fix: "Set sides to a safe integer of at least 3, or omit it to use the default.",
    });
  const checks: readonly IAutoMovieConstraintValidation[] = [
    validateServiceNetwork({ network, environment }),
    validateWetZones({ network, environment }),
  ];
  const warnings: (IAutoMovieConstraintError | IAutoMovieGeometryError)[] = [];
  for (const check of checks) {
    if (!check.success) for (const error of check.errors) errors.push(error);
    for (const warning of check.warnings ?? []) warnings.push(warning);
  }
  if (errors.length !== 0)
    return {
      success: false,
      value: null,
      errors,
      ...(warnings.length === 0 ? {} : { warnings }),
    };

  const runs: { segment: IAutoMovieServiceSegment; mesh: () => IAutoMovieMesh }[] = [];
  for (const [index, segment] of network.segments.entries()) {
    const prepared = prepareMeshSweep({
      sweep: {
        spine: {
          points: segment.route,
          normal: across(segment.route),
        },
        stations: [
          {
            at: 0,
            section: { type: "polygon", points: section(segment.radius, sides) },
          },
        ],
        correspondence: "parameter",
      },
      shading: "smooth",
    });
    const locate = (finding: IAutoMovieGeometryError): IAutoMovieGeometryError => {
      const point = /^\$input\.(?:sweep\.)?spine\.points(.*)$/.exec(finding.path);
      return {
        ...finding,
        path: point === null
          ? `$input.segments[${index}]${finding.path.slice("$input".length)}`
          : `$input.segments[${index}].route${point[1]}`,
      };
    };
    warnings.push(...(prepared.warnings ?? []).map(locate));
    if (!prepared.success) errors.push(...prepared.errors.map(locate));
    else runs.push({ segment, mesh: prepared.value });
  }
  const advice: Pick<IAutoMovieLowerServiceNetwork.IResult, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0)
    return { success: false, value: null, errors, ...advice };

  const models: IAutoMovieModel[] = [];
  const set: IAutoMovieStageSetPiece[] = [];
  for (const { segment, mesh } of runs) {
    const id: string = `${network.id}/${segment.id}`;
    models.push({
      id,
      name: `service run ${segment.id}`,
      origin: "generated",
      skeleton: null,
      body: null,
      asset: null,
      materials: [],
      parts: [
        {
          id: "run",
          name: null,
          geometry: {
            type: "mesh",
            mesh: mesh(),
          },
          material: null,
          attachedBone: null,
          transform: null,
        },
      ],
    });
    // The swept mesh is already world-space, so the piece states no rotation
    // and no scale at all: an identity written out is a transform a later
    // consumer could compose against, and there is nothing here to compose.
    set.push({ node: id, model: id, position: { x: 0, y: 0, z: 0 } });
  }
  return { success: true, value: { models, set }, ...advice };
}
