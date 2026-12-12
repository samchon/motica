import {
  AutoMovieEngineIllinois,
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewParameter,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanFootSource,
  IAutoMovieHumanLegProximal,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanFootSourceAt } from "../../foot/foot-source/humanFootSourceAt";
import { humanFootSourcePrepare } from "../../foot/foot-source/humanFootSourcePrepare";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Constrain only the unmeasured pole-to-thigh outward source. The canonical
 * parent is level in its actual declared X/Z chart; the child reference and
 * contact must lie on the same unchanged straight femur run. The contact
 * matches a local parent exit, not the parent's global half breadth.
 *
 * @evidence contracts/common.md#principled-implementation Uses the parent's full native phase and physical total2, the actual child frame and exact original pole parameter; copies all original scalar values/two parameter jets from the public thigh onward.
 * @evidence contracts/common.md#clear-and-simple-design One source-authoring result precedes the existing common definition/loft path.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Refuses unsupported charts, missing jets, invalid contact order or nonzero ray/plane residuals instead of moving inputs or shrinking measured sections.
 * @evidence contracts/common.md#meaningful-documentation Reports the limited lateral transfer and preserves the caller's responsibility to consume the same final parent after coupled tape solving.
 * @evidence contracts/performance.md#efficient-algorithms At most one hundred fixed-size root evaluations and O(n) knot reads; no raw geometry is built.
 * @evidence contracts/performance.md#reuse-equivalent-work The prepared native field serves the root, final point and both implicit derivatives; the old outline supplies all retained spans.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Only the authored outline and its finite ownership record escape synchronous preparation.
 */
export function humanLegProximalCreate(
  child: IAutoMovieViewPart,
  thigh: number,
  parent: IAutoMovieHumanLegProximal.IParent,
  outward: 1 | -1,
): IAutoMovieHumanLegProximal.IResult {
  const definition: IAutoMovieHumanSourceDefinition = parent.definition;
  if (definition.part === null || definition.view === null)
    throw new Error("Proximal leg needs its actual parent definition");
  const axis: typeof definition.view.axis = definition.view.axis;
  if (
    axis.type !== "parallel" ||
    axis.u.x !== 1 ||
    axis.u.y !== 0 ||
    axis.u.z !== 0 ||
    axis.v.x !== 0 ||
    axis.v.y !== 0 ||
    axis.v.z !== 1 ||
    axis.origin.y.parameter !== undefined ||
    axis.origin.y.knots.some(
      (knot: (typeof axis.origin.y.knots)[number]): boolean =>
        knot.value !== knot.station,
    )
  )
    throw new Error(
      "Proximal leg transfer needs the actual level X/Z parent with its identity height clock",
    );
  const owner: IAutoMovieHumanFootSource.ISource =
    humanFootSourcePrepare(definition.part);
  const section: IAutoMovieHumanFootSource.IStation =
    humanFootSourceAt(owner, parent.station);
  const frame: ReturnType<IAutoMovieViewPart["axis"]["at"]> =
    owner.part.axis.at(parent.station);
  if (
    Math.abs(frame.origin[1] - parent.station) > 1e-9 ||
    frame.u.some(
      (value: number, index: number): boolean => value !== [1, 0, 0][index],
    ) ||
    frame.v.some(
      (value: number, index: number): boolean => value !== [0, 0, 1][index],
    )
  )
    throw new Error(
      "Actual proximal parent frame differs from its level source declaration",
    );
  const reference: ReturnType<IAutoMovieViewPart["axis"]["at"]> =
    child.axis.at(thigh);
  const advance: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    reference.v,
    reference.u,
  );
  const direction: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    reference.v,
    outward,
  );
  if (direction[2] === 0)
    throw new Error("Proximal lateral guide has no world lateral direction");
  function point(phi: number): AutoMovieVector3Tuple {
    const local: ReturnType<IAutoMovieHumanFootSource.IStation["phase"]> =
      section.phase(phi);
    return AutoMovieEngineSolidVector.add(
      frame.origin,
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(frame.u, local.p[0]),
        AutoMovieEngineSolidVector.scale(frame.v, local.p[1]),
      ),
    );
  }
  function residual(phi: number): number {
    return AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(point(phi), reference.origin),
      reference.u,
    );
  }
  const start: number = direction[2] > 0 ? 0 : Math.PI;
  const phase: number | null = AutoMovieEngineIllinois.root(
    residual,
    start,
    start + Math.PI,
    1e-9,
    100,
  );
  if (
    phase === null ||
    Math.abs(phase) === Infinity ||
    Math.abs(residual(phase)) > 1e-9
  )
    throw new Error(
      "Canonical hip section has no residual-checked femur lateral-plane contact",
    );
  const contactPoint: AutoMovieVector3Tuple = point(phase);
  const station: number =
    thigh + AutoMovieEngineSolidVector.dot(AutoMovieEngineSolidVector.sub(contactPoint, reference.origin), advance);
  const childFrame: IAutoMovieHumanLegProximal.FrameJet | null =
    child.axis.jet?.(station) ?? null;
  const parentFrame: IAutoMovieHumanLegProximal.FrameJet | null =
    owner.part.axis.jet?.(parent.station) ?? null;
  if (childFrame === null || parentFrame === null || section.jet === null)
    throw new Error(
      "Proximal local parent transfer needs available physical2, not zero replacements",
    );
  const actual: ReturnType<IAutoMovieViewPart["axis"]["at"]> =
    child.axis.at(station);
  const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    actual.v,
    outward,
  );
  const radius: number = AutoMovieEngineSolidVector.dot(
    AutoMovieEngineSolidVector.sub(contactPoint, actual.origin),
    d,
  );
  if (
    station <= child.stations[0]! || station >= thigh || radius <= 0 ||
    Math.hypot(
      ...AutoMovieEngineSolidVector.sub(contactPoint, AutoMovieEngineSolidVector.add(actual.origin, AutoMovieEngineSolidVector.scale(d, radius))),
    ) > 1e-9
  )
    throw new Error(
      "Actual hip contact is outside the unmeasured straight proximal leg interval",
    );
  const jet: ReturnType<
    NonNullable<IAutoMovieHumanFootSource.IStation["jet"]>
  > = section.jet(phase);
  const pp: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
    parentFrame.first.origin,
    [jet.s[0], 0, jet.s[1]],
  );
  const ppp: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
    parentFrame.second.origin,
    [jet.ss[0], 0, jet.ss[1]],
  );
  const pt: AutoMovieVector3Tuple = [jet.t[0], 0, jet.t[1]];
  const pst: AutoMovieVector3Tuple = [jet.st[0], 0, jet.st[1]];
  const ptt: AutoMovieVector3Tuple = [jet.tt[0], 0, jet.tt[1]];
  const ds: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    childFrame.first.v,
    outward,
  );
  const dss: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    childFrame.second.v,
    outward,
  );
  const qs: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
    childFrame.first.origin,
    AutoMovieEngineSolidVector.scale(ds, radius),
  );
  const fr: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    AutoMovieEngineSolidVector.scale(pp, d[1]),
    d,
  );
  const fs: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    AutoMovieEngineSolidVector.scale(pp, qs[1]),
    qs,
  );
  const first: [number, number] = solve(
    fr,
    pt,
    AutoMovieEngineSolidVector.scale(fs, -1),
  );
  const yFirst: number = qs[1] + d[1] * first[0];
  const known: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
    AutoMovieEngineSolidVector.add(
      childFrame.second.origin,
      AutoMovieEngineSolidVector.scale(dss, radius),
    ),
    AutoMovieEngineSolidVector.scale(ds, 2 * first[0]),
  );
  const parentKnown: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
    AutoMovieEngineSolidVector.add(
      AutoMovieEngineSolidVector.scale(ppp, yFirst * yFirst),
      AutoMovieEngineSolidVector.scale(pst, 2 * yFirst * first[1]),
    ),
    AutoMovieEngineSolidVector.add(
      AutoMovieEngineSolidVector.scale(ptt, first[1] * first[1]),
      AutoMovieEngineSolidVector.scale(pp, known[1]),
    ),
  );
  const second: [number, number] = solve(
    fr,
    pt,
    AutoMovieEngineSolidVector.sub(known, parentKnown),
  );
  const contact: IAutoMovieHumanLegProximal.IContact = {
    parent,
    owner,
    phase,
    point: contactPoint,
    station,
    outward,
    radius: [radius, first[0], second[0]],
    parentFrame,
    childFrame,
  };
  const originalResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(
      outward === 1 ? child.side.positive : child.side.negative,
      { bottom: child.stations[0]!, top: child.stations.at(-1)! },
    );
  if (!originalResult.success) throw new Error(humanResultReason(originalResult));
  const original: IAutoMovieViewOutline.IOutline = originalResult.value;
  if (
    original.knots.some(
      (knot: IAutoMovieViewPart.IKnot): boolean =>
        knot.station > child.stations[0]! && knot.station < thigh,
    )
  )
    throw new Error(
      "Proximal authoring cannot discard an existing named input before the thigh",
    );
  const change: [number, number] | null = AutoMovieEngineViewParameter.jet(
    original.parameter,
    station,
  );
  if (change === null)
    throw new Error(
      "Proximal contact has no regular source-parameter change",
    );
  const span: number = original.spline.xs.at(-1)! - original.spline.xs[0]!;
  const firstParameter: number = (outward * first[0]) / change[0];
  const knots: IAutoMovieViewPart.IKnot[] = [
    original.knots[0]!,
    {
      site: "actual hip parent lateral contact",
      station,
      value: outward * radius,
      jet: {
        first: firstParameter * span,
        second:
          ((outward * second[0] - firstParameter * change[1]) /
            (change[0] * change[0])) *
          span *
          span,
      },
    },
  ];
  for (const knot of original.knots.filter(
    (value: IAutoMovieViewPart.IKnot): boolean => value.station >= thigh,
  )) {
    const readingResult = AutoMovieEngineViewOutlineRead.at(
      original,
      knot.station,
    );
    if (!readingResult.success) throw new Error(humanResultReason(readingResult));
    const reading = readingResult.value;
    knots.push({
      ...knot,
      value: reading.value,
      jet: {
        first: reading.parameterJet[0] * span,
        second: reading.parameterJet[1] * span * span,
      },
    });
  }
  return { outline: { knots, parameter: original.parameter }, contact };
}

/**
 * Solve the same implicit X/Z contact equations, rejecting degeneracy.
 */
function solve(
  a: AutoMovieVector3Tuple,
  b: AutoMovieVector3Tuple,
  rhs: AutoMovieVector3Tuple,
): [number, number] {
  const determinant: number = a[0] * b[2] - a[2] * b[0];
  const result: [number, number] = [
    (rhs[0] * b[2] - rhs[2] * b[0]) / determinant,
    (a[0] * rhs[2] - a[2] * rhs[0]) / determinant,
  ];
  if (
    determinant === 0 ||
    Math.abs(determinant) === Infinity ||
    !result.every((value: number): boolean => Math.abs(value) !== Infinity)
  )
    throw new Error(
      "Actual parent lateral contact has no implicit physical2",
    );
  return result;
}
