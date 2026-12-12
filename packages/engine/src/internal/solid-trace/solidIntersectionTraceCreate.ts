import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  IAutoMovieLoftContract,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidIntersectionWalk,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTraceLaw,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { AutoMovieEngineSolidTraceSolve } from "../../geometry/AutoMovieEngineSolidTraceSolve";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidDomainJet } from "./solidDomainJet";
import { solidIntersectionTraceAtlas } from "./solidIntersectionTraceAtlas";
import { solidIntersectionTraceBeyond } from "./solidIntersectionTraceBeyond";
import { solidIntersectionWalkCreate } from "./solidIntersectionWalkCreate";
import { solidTraceLawOf } from "./solidTraceLawOf";
import { solidTraceSolveAdvance } from "./solidTraceSolveAdvance";
import { solidTraceSolveShifted } from "./solidTraceSolveShifted";
import { solidTraceSolveSolve } from "./solidTraceSolveSolve";

export function solidIntersectionTraceCreate(
  input: IAutoMovieSolidIntersection.IInput,
  walkSteps: number,
  walkPoints: number,
  closingSteps: number,
): IAutoMovieSolidIntersection.IResult {
  /*
   * Read original top-level inputs in the same order before any surface
   * callback.
   */
  const {
    part,
    count,
    tolerance,
    grazing,
  }: IAutoMovieSolidIntersection.IInput = input;

  /*
   * Normalize the original host without copying an existing atlas.
   */
  const host: IAutoMovieSolidAtlas = solidIntersectionTraceAtlas(input.host);

  /*
   * Borrow the requested parameter or use the original phase default.
   */
  const parameter: IAutoMovieSolidIntersection.IParameter = input.parameter ?? { kind: "phase" };

  /*
   * Original diagnostic identity for this part/host pair.
   */
  const producer: string = `solid.intersection.${part.name}.${host.name}`;

  /*
   * Diagnostics in original traversal and grazing-observation order.
   */
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];

  /** Report a failure as the null-curve result. */
  function report(
    contract: string,
    detail: string,
    findings?: readonly IAutoMovieGeometryError[],
  ): IAutoMovieSolidIntersection.IResult {
    diagnostics.push({ producer, level: 6, contract, detail, ...(findings === undefined ? {} : { findings }) });
    return { curve: null, diagnostics };
  }
  if (part.period === undefined)
    return report("periodic part", `${part.name} has no periodic phase`);
  if (count < 8)
    return report("trace count", `${count} points per turn, under 8`);

  /*
   * One full parameter turn in radians.
   */
  const turn: number = 2 * Math.PI;

  // The parameter's law, the seed's parameter and the seed refined at it.

  /*
   * Law selected by the original phase/angle/arc branch.
   */
  let law: IAutoMovieSolidTraceLaw.ILaw;

  /*
   * Original starting parameter for one turn.
   */
  let t0: number;

  /*
   * Seed corrected by the existing law-specific solve.
   */
  let first: IAutoMovieSolidIntersection.IPoint | null;

  /*
   * The last meeting attempt's refusal, named in the diagnostic when the seed
   * or the trace is lost.
   */
  const attempt: AutoMovieEngineSolidTraceSolve.IObservation = {
    failure: null,
    trial: null,
    meeting: null,
    step: null,
  };

  /**
   * Describe the last recorded refusal, if any.
   *
   * Names its guard, face, chart point, residual and crossings left.
   */
  function refusal(): string {
    const last: AutoMovieEngineSolidTraceSolve.IFailure | null =
      attempt.failure;
    return last === null
      ? ""
      : `: ${last.reason} on host face ${host.faces[last.face]?.name ?? last.face} at [${last.chart.join(", ")}], gap ${last.gap ?? "unread"} mm, crossings left ${last.budget ?? "unread"}`;
  }
  if (parameter.kind === "arc") {
    /*
     * Arc preparation with the unchanged public step constants.
     */
    const walkedResult: IAutoMovieResult<IAutoMovieSolidIntersectionWalk.IWalk, IAutoMovieGeometryError, null> =
      solidIntersectionWalkCreate(
        part,
        host,
        input,
        count,
        tolerance,
        walkSteps,
        walkPoints,
        closingSteps,
      );
    if (!walkedResult.success)
      return report("traced loop", readGeometryFailureReason(walkedResult), walkedResult.errors);
    const walked: IAutoMovieSolidIntersectionWalk.IWalk = walkedResult.value;
    law = walked.law;
    t0 = 0;
    first = solidTraceSolveSolve(
      part,
      host,
      law,
      0,
      walked.x,
      walked.face,
      tolerance,
      attempt,
    );
  } else {
    /*
     * Original phase/angle law admission result.
     */
    const made: IAutoMovieSolidTraceLaw.ILaw | null =
      solidTraceLawOf(parameter);
    if (made === null)
      return report(
        "parameter",
        "the angle parameter's normal and reference are parallel or zero",
      );
    law = made;
    const seed: ReturnType<typeof solidDomainJet> = solidDomainJet(
      part,
      input.seed.s,
      input.seed.phi,
    );
    if (!seed.success) return report("one loop per contact", readGeometryFailureReason(seed), seed.errors);
    const seedJet: IAutoMovieSolidSurface.IJet | null = seed.value;
    if (seedJet === null)
      return report(
        "one loop per contact",
        "the seed has no owned regular surface chart",
      );
    t0 = parameter.kind === "phase" ? input.seed.phi : law.angle(seedJet.p);
    first = solidTraceSolveSolve(
      part,
      host,
      law,
      t0,
      [input.seed.s, input.seed.phi, input.seed.y, input.seed.theta],
      input.seed.face ?? 0,
      tolerance,
      attempt,
    );
  }
  if (first === null)
    return report(
      "one loop per contact",
      `no meeting near the seed (phi ${input.seed.phi}, s ${input.seed.s}, y ${input.seed.y}, theta ${input.seed.theta})${refusal()}`,
    );

  // Continuation over one turn, each target reached by halving steps.

  /*
   * The same point array later exposed publicly and captured by at.
   */
  const points: IAutoMovieSolidIntersection.IPoint[] = [first];

  /*
   * Latest accepted point, including the final closure observation.
   */
  let current: IAutoMovieSolidIntersection.IPoint = first;
  for (let i: number = 1; i <= count; i++) {
    /*
     * Original uniform target over one turn.
     */
    const target: number = t0 + (turn * i) / count;

    /*
     * Next point returned by the unchanged continuation owner.
     */
    const next: IAutoMovieSolidIntersection.IPoint | null = solidTraceSolveAdvance(
      part,
      host,
      law,
      current,
      target,
      tolerance,
      attempt,
    );
    if (next === null)
      return report(
        "traced loop",
        `lost at t ${current.t}, toward ${target}${refusal()}; from host face ${host.faces[current.face]?.name ?? current.face} at [${[current.s, current.phi, current.y, current.theta].join(", ")}]` +
          (attempt.step === null
            ? ""
            : `, last step ${attempt.step.h}, correction ${attempt.step.distance ?? "none"} mm against ${attempt.step.allowance ?? "none"} mm`),
      );
    current = next;
    if (i < count) points.push(next);
  }

  // Closure: the same part and host points after one turn, each phase
  // changed by whole periods.

  /*
   * Original starting host face for closure measurements.
   */
  const home: IAutoMovieSolidSurface = host.faces[first.face]!;

  /*
   * Whether the last point returned to that original face.
   */
  const same: boolean = current.face === first.face;

  /*
   * Original whole-turn host phase observation.
   */
  const winding: number =
    home.period === undefined || !same
      ? 0
      : Math.round((current.theta - first.theta) / home.period);

  /*
   * Host phase shift applied to the periodic reader.
   */
  const shift: number = home.period === undefined ? 0 : winding * home.period;

  /*
   * Original whole-turn part phase observation.
   */
  const partWinding: number = Math.round(
    (current.phi - first.phi) / part.period,
  );

  /*
   * Part phase shift retained by the same reader.
   */
  const partShift: number = partWinding * part.period;

  /*
   * Part metric used by the original closure test.
   */
  const a0: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
    part,
    first.s,
    first.phi,
  ).value;

  /*
   * Host metric at the original starting chart point.
   */
  const b0: IAutoMovieSolidSurface.IJet | null = solidDomainJet(
    home,
    first.y,
    first.theta,
  ).value;
  if (a0 === null || b0 === null)
    return report(
      "regular chart",
      "the original closure metric has no admitted physical2",
    );

  /*
   * Original maximum chart displacement measured through local surface
   * speeds.
   */
  const closed: number = Math.max(
    Math.abs(current.s - first.s) * AutoMovieEngineSolidVector.norm(a0.u),
    Math.abs(current.phi - partShift - first.phi) * AutoMovieEngineSolidVector.norm(a0.v),
    same
      ? Math.abs(current.y - first.y) * AutoMovieEngineSolidVector.norm(b0.u)
      : Infinity,
    Math.abs(current.theta - shift - first.theta) * AutoMovieEngineSolidVector.norm(b0.v),
  );
  if (closed > 10 * tolerance)
    return report(
      "one loop per contact",
      `the trace returns ${closed} mm from its start after one turn`,
    );

  // Every traced point inside both surfaces' own ranges: past a chain's
  // end layer the solver extension is not owned surface skin.
  for (const p of points) {
    /*
     * Original ordered part-domain then host-domain observation.
     */
    const partDomain: IAutoMovieResult<null, IAutoMovieGeometryError, null> = solidIntersectionTraceBeyond(
      part,
      p.s,
    );
    const domain: IAutoMovieResult<null, IAutoMovieGeometryError, null> = !partDomain.success
      ? partDomain
      : solidIntersectionTraceBeyond(host.faces[p.face]!, p.y);
    if (!domain.success)
      return report(
        "inside the layers",
        `at t ${p.t}: ${readGeometryFailureReason(domain)}; build the part far enough to cross its host inside both chains' layers`,
        domain.errors,
      );
  }

  // Tangential contacts along the loop.
  for (const p of points)
    if (p.angle < grazing)
      diagnostics.push({
        producer,
        level: 6,
        contract: "transversal contact",
        detail: `tangent planes ${p.angle} rad apart at t ${p.t}, under ${grazing}`,
      });

  /** Read the curve at any parameter from stored points, law and faces. */
  const at: IAutoMovieSolidIntersection.ICurve["at"] = (t: number): IAutoMovieSolidIntersection.IPoint | null => {
    // The nearest traced point by parameter, the loop's own copy of the
    // start closing the turn.

    /*
     * Original whole-turn reduction for a finite real query.
     */
    const turns: number = Math.floor((t - t0) / turn);

    /*
     * Query on the same base parameter turn.
     */
    const local: number = t - turns * turn;

    /*
     * Original rounded nearest stored-parameter index.
     */
    const k: number = Math.round(((local - t0) / turn) * count);

    /*
     * Original stored point or shifted copy used for correction.
     */
    const from: IAutoMovieSolidIntersection.IPoint =
      k >= count
        ? solidTraceSolveShifted(points[0]!, shift, partShift, turn)
        : points[k]!;

    /*
     * Correction result before restoring whole-turn shifts.
     */
    const p: IAutoMovieSolidIntersection.IPoint | null = solidTraceSolveAdvance(
      part,
      host,
      law,
      from,
      local,
      tolerance,
    );
    return p === null
      ? null
      : solidTraceSolveShifted(
          p,
          turns * shift,
          turns * partShift,
          turns * turn,
        );
  };
  return {
    curve: {
      part: part.name,
      host: host.name,
      parameter,
      points,
      winding,
      partWinding,
      at,
    },
    diagnostics,
  };
}
