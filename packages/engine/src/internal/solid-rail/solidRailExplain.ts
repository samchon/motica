import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidRail,
  IAutoMovieSolidRailPartWidth,
  IAutoMovieSolidRailSolve,
  IAutoMovieSolidRailSolveAtlasSection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidDomainJet } from "../solid-trace/solidDomainJet";
import { SOLID_RAIL_ROUNDING } from "./SOLID_RAIL_ROUNDING";
import { SOLID_RAIL_STEPS } from "./SOLID_RAIL_STEPS";
import { SOLID_RAIL_SWITCHES } from "./SOLID_RAIL_SWITCHES";
import { solidRailLeaned } from "./solidRailLeaned";
import { solidRailOffset } from "./solidRailOffset";
import { solidRailPlane } from "./solidRailPlane";
import { solidRailSection } from "./solidRailSection";
import { solidRailSolveAtlas } from "./solidRailSolveAtlas";
import { solidRailSolveProject } from "./solidRailSolveProject";
import { solidRailSquare } from "./solidRailSquare";

export function solidRailExplain(
  part: IAutoMovieSolidSurface,
  host: IAutoMovieSolidAtlas,
  curve: IAutoMovieSolidIntersection.IPoint,
  keep: IAutoMovieSolidRail.Keep,
  partWidth: IAutoMovieSolidRail.IAtPartWidth,
  hostWidth: number,
  mode: IAutoMovieSolidRail.Mode = "station",
  toward?: IAutoMovieSolidRail.IToward,
  lean: number = 1,
  projectLeanAtRail: boolean = false,
): IAutoMovieSolidRail.IExplanation {
  const width: IAutoMovieSolidRailPartWidth =
    typeof partWidth === "number"
      ? { type: "chord", chord: partWidth }
      : partWidth.type === undefined
        ? { type: "station", station: partWidth.station }
        : partWidth;
  const quantities: Record<string, number> = {
    face: curve.face,
    s: curve.s,
    phi: curve.phi,
    y: curve.y,
    theta: curve.theta,
    hostWidth,
    ...(width.type === "chord"
      ? { partWidth: width.chord }
      : { partStation: width.station }),
  };
  const warnings: IAutoMovieGeometryError[] = [];
  let sourceErrors: readonly IAutoMovieGeometryError[] | undefined;
  /** Explain the failed premise with the quantities and findings already read. */
  function refuse(premise: string): IAutoMovieSolidRail.IExplanation {
    return {
      rail: null,
      refusal: premise,
      quantities,
      ...(sourceErrors === undefined ? {} : { errors: sourceErrors }),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  /** Record the outcome of a chart read used by the solve. */
  function readJet(
    surface: IAutoMovieSolidSurface,
    u: number,
    v: number,
  ): IAutoMovieSolidSurface.IJet | null {
    const sampled = solidDomainJet(surface, u, v);
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success) sourceErrors = sampled.errors;
    return sampled.value;
  }
  const a = readJet(part, curve.s, curve.phi);
  if (a === null) return refuse("the part has no jet at the curve point");
  const surface: IAutoMovieSolidSurface = host.faces[curve.face]!;
  const b = readJet(surface, curve.y, curve.theta);
  if (b === null) return refuse("the host face has no jet at the curve point");
  const outA: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.cross(a.u, a.v),
  );
  const outB: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.cross(b.u, b.v),
  );
  if (outA === null)
    return refuse("the part's normal vanishes at the curve point");
  if (outB === null)
    return refuse("the host's normal vanishes at the curve point");
  quantities.normals = AutoMovieEngineSolidVector.dot(outA, outB);
  const nA: AutoMovieVector3Tuple = [
    outA[0] * part.orientation,
    outA[1] * part.orientation,
    outA[2] * part.orientation,
  ];
  const nB: AutoMovieVector3Tuple = [
    outB[0] * surface.orientation,
    outB[1] * surface.orientation,
    outB[2] * surface.orientation,
  ];

  // The part's kept side: along its station, or square to the curve.
  let s: number;
  let phi: number = curve.phi;
  let partAcross: [number, number];
  let sigma: number;
  if (mode === "station") {
    // A declared loop names the kept direction itself; the normals name it through the kept side.
    const facing: number = AutoMovieEngineSolidVector.dot(
      a.u,
      toward === undefined ? nB : toward.part,
    );
    quantities.facing = facing;
    quantities.stationSpeed = AutoMovieEngineSolidVector.norm(a.u);
    if (Math.abs(facing) <= 0)
      return refuse(
        "the part's station line is parallel to the host (facing 0)",
      );
    const side: number =
      facing > 0 === (toward !== undefined || keep === "outside") ? 1 : -1;
    quantities.side = side;
    sigma = side;
    partAcross = [side / AutoMovieEngineSolidVector.norm(a.u), 0];
    if (width.type === "chord") {
      const lambda: number | null = solidRailOffset(
        (l: number): IAutoMovieSolidSurface.IJet | null =>
          l === 0 ? a : readJet(part, curve.s + side * l, curve.phi),
        [side, 0],
        curve.point,
        width.chord,
      );
      if (lambda === null)
        return refuse(
          "the part's chord along its station line found no solution",
        );
      quantities.lambda = lambda;
      s = curve.s + side * lambda;
    } else {
      if (side * (width.station - curve.s) <= 0)
        return refuse(
          `the part's rail station ${width.station} does not lie on its kept side (side ${side}) of the curve point's station ${curve.s}`,
        );
      s = width.station;
    }
  } else {
    if (width.type !== "chord")
      return refuse("a fixed part station needs the station mode");
    const e: [number, number] | null = solidRailSquare(
      a,
      [curve.rate[0], curve.rate[1]],
      toward === undefined ? nB : toward.part,
      toward !== undefined || keep === "outside" ? 1 : -1,
      quantities,
      "part",
    );
    if (e === null)
      return refuse(
        "the part's square direction failed (metric solve, vanishing speed or no side toward the host's normal)",
      );
    if (mode === "lean") solidRailLeaned(a, e, lean);
    quantities.partSquareS = e[0];
    quantities.partSquarePhi = e[1];
    partAcross = e;
    sigma = e[0] >= 0 ? 1 : -1;
    const lambda: number | null = solidRailOffset(
      (l: number): IAutoMovieSolidSurface.IJet | null =>
        l === 0 ? a : readJet(part, curve.s + l * e[0], curve.phi + l * e[1]),
      e,
      curve.point,
      width.chord,
    );
    if (lambda === null)
      return refuse(
        "the part's chord along its square direction found no solution",
      );
    quantities.lambda = lambda;
    const section = solidRailSection(
      part,
      [curve.s + lambda * e[0], curve.phi + lambda * e[1]],
      curve.point,
      solidRailPlane(a, e),
      width.chord,
    );
    if (section.warnings !== undefined) warnings.push(...section.warnings);
    if (!section.success) sourceErrors = section.errors;
    const refined = section.value;
    if (refined === null)
      return refuse("the part's normal-section refinement did not converge");
    s = refined[0];
    phi = refined[1];
  }
  quantities.partS = s;
  quantities.partPhi = phi;

  // The host's direction square to the preimage, turned toward the
  // outside of the part.
  quantities.hostRateY = curve.rate[2];
  quantities.hostRateTheta = curve.rate[3];
  quantities.hostToward =
    AutoMovieEngineSolidVector.dot(AutoMovieEngineSolidVector.cross(b.u, b.v), nA) / (AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.cross(b.u, b.v)) || 1);
  const across: [number, number] | null = solidRailSquare(
    b,
    [curve.rate[2], curve.rate[3]],
    toward === undefined ? nA : toward.host,
    1,
    quantities,
    "host",
  );
  if (across === null)
    return refuse(
      "the host's square direction failed (metric solve, vanishing speed or no side toward the part's normal)",
    );
  quantities.acrossY = across[0];
  quantities.acrossTheta = across[1];
  const report: IAutoMovieSolidRailSolve.IAtlasReport = {
    reason: "",
    numbers: {},
  };
  // The initial chart displacement selects a local branch; every equation
  // is subsequently read on its actual retained face, including neighbours.
  const settled: IAutoMovieSolidRailSolveAtlasSection | null =
    solidRailSolveAtlas(
      host,
      curve.face,
      [curve.y + hostWidth * across[0], curve.theta + hostWidth * across[1]],
      curve.point,
      solidRailPlane(b, across),
      AutoMovieEngineSolidVector.combine([
        [across[0], b.u],
        [across[1], b.v],
      ]),
      hostWidth,
      SOLID_RAIL_STEPS,
      SOLID_RAIL_ROUNDING,
      SOLID_RAIL_SWITCHES,
      report,
    );
  for (const [key, value] of Object.entries(report.numbers))
    quantities["atlas." + key] = value;
  if (settled === null) {
    sourceErrors = report.errors;
    return refuse(
      "the host's normal-section solve across the atlas: " + report.reason,
    );
  }
  const face: number = settled.face;
  const hostChart: [number, number] = settled.chart;
  const direction: [number, number] = settled.direction;
  quantities.hostFace = face;
  quantities.hostY = hostChart[0];
  quantities.hostTheta = hostChart[1];
  const partJet = readJet(part, s, phi);
  if (partJet === null) return refuse("the part has no jet at its rail");
  const hostJet = readJet(
    host.faces[face]!,
    hostChart[0],
    hostChart[1],
  );
  if (hostJet === null) return refuse("the host face has no jet at its rail");
  if (mode === "lean" && projectLeanAtRail) {
    // The lean is chosen on the contact chart. Carry the same direction in
    // world space to the rail, as the host's normal-section solve does.
    const world: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
      [partAcross[0], a.u],
      [partAcross[1], a.v],
    ]);
    const atRail: [number, number] | null =
      solidRailSolveProject(partJet, world);
    if (atRail === null)
      return refuse("the outward direction does not project onto the part rail");
    partAcross = atRail;
  }
  return {
    rail: {
      curve,
      s,
      phi,
      sigma,
      partAcross,
      partPoint: partJet.p,
      hostFace: face,
      host: hostChart,
      across: direction,
      hostPoint: hostJet.p,
    },
    refusal: null,
    quantities,
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
