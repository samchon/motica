import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
} from "@automovie/engine";
import type {
  IAutoMovieLoftSectionPhase,
  IAutoMovieHumanHeadDome,
  IAutoMovieHumanHeadDomeHost,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadDomeHostLocate } from "./humanHeadDomeHostLocate";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * First bracketed regular contact of the unchanged nominal cap axis and its
 * original material parent.
 *
 * @evidence contracts/common.md#principled-implementation Searches the declared axis segment on original knot-plane intervals, using the complete signed native field and actual parallel planes. Exact endpoints remain authoritative; a missing bracket, point pole or unresolved 1e-8 mm radial residual is rejected rather than moved.
 * @evidence contracts/common.md#clear-and-simple-design One original admission and one contact owner serve every regional cap; placement anchors remain independent metadata.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No output mesh, domain extension, seed clamp, alternate parent or missing derivative supplies contact. Bracket detection does not certify unbracketed tangencies or the complete footprint.
 * @evidence contracts/common.md#meaningful-documentation The parameter is physical mm from the original nominal base toward its original apex; the first regular bracket is the explicit selection convention.
 * @evidence contracts/performance.md#efficient-algorithms Linear scalar admission, O(n) actual-axis site queries and O(n log n) source-site sorting precede endpoint/final readings and at most forty-eight bisections per bracket. A plane inverse retains up to fifty-six actual-axis queries and scalar lookup costs; fixed-plane readers reuse their located station.
 * @evidence contracts/performance.md#reuse-equivalent-work One admitted source serves the entire search and returned datum; fixed-plane frame and native phase preparation are shared by every residual query.
 * @evidence contracts/performance.md#bound-retention-and-release-resources O(n) sites and local search readings are call-owned; only the selected original source/frame/contact survive in IHost.
 */
export function humanHeadDomeHostContact(
  parent: IAutoMovieViewPart,
  dome: Omit<IAutoMovieHumanHeadDome.IDome, "host">,
): IAutoMovieHumanHeadDomeHost.IHost {
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(parent);
  if (admitted === null || !admitted.success)
    throw new Error(
      `Dome parent ${parent.name} has no admitted original direct field`,
    );
  const source: IAutoMovieLoftViewSource.ISource = admitted.value;
  const first: IAutoMovieLoftSectionFrame = parent.axis.at(source.domain[0]);
  const normal: [number, number, number] = [
    first.v[1] * first.u[2] - first.v[2] * first.u[1],
    first.v[2] * first.u[0] - first.v[0] * first.u[2],
    first.v[0] * first.u[1] - first.v[1] * first.u[0],
  ];
  function dot(value: readonly number[]): number {
    return normal.reduce(
      (sum: number, x: number, i: number): number => sum + x * value[i]!,
      0,
    );
  }
  const rate: number = dot(dome.outward);
  const fixed: IAutoMovieHumanHeadDomeHost.IHost | null =
    rate === 0 ? humanHeadDomeHostLocate(parent, source, dome.origin) : null;
  const fields: readonly IAutoMovieViewOutline.IOutline[] = [
    ...source.extents,
    ...(source.fullness.kind === "top"
      ? source.fullness.shoulders
      : [source.fullness.owner, ...(source.fullness.departures ?? [])]),
  ];
  const stations: number[] = [
    ...new Set([
      ...source.domain,
      ...parent.stations,
      ...fields.flatMap((outline: IAutoMovieViewOutline.IOutline): number[] =>
        outline.knots.map(
          (knot: IAutoMovieViewPart.IKnot): number => knot.station,
        ),
      ),
      ...source.caps.flatMap(
        (cap: IAutoMovieLoftViewSource.ISource["caps"][number]): number[] =>
          cap.near === null ? [cap.pole] : [cap.pole, cap.near],
      ),
    ]),
  ].filter(
    (station: number): boolean =>
      station >= source.domain[0] && station <= source.domain[1],
  );
  const parameters: Map<number, number> = new Map(
    rate === 0
      ? []
      : stations.map((station: number): [number, number] => [
          dot(
            parent.axis
              .at(station)
              .origin.map(
                (value: number, i: number): number => value - dome.origin[i]!,
              ),
          ) / rate,
          station,
        ]),
  );
  const ends: number[] =
    rate === 0
      ? [0, dome.height]
      : source.domain.map(
          (station: number): number =>
            dot(
              parent.axis
                .at(station)
                .origin.map(
                  (value: number, i: number): number =>
                    value - dome.origin[i]!,
                ),
            ) / rate,
        );
  const low: number = Math.max(0, Math.min(...ends));
  const high: number = Math.min(dome.height, Math.max(...ends));
  if (high <= low)
    throw new Error(
      `Dome ${dome.name} has no nominal-axis interval in original parent ${parent.name}`,
    );
  const sites: number[] = [
    ...new Set([
      low,
      ...(rate === 0 ? [dome.height / 2] : [...parameters.keys()]).filter(
        (value: number): boolean => value > low && value < high,
      ),
      high,
    ]),
  ].sort((a: number, b: number): number => a - b);
  function readValues(station: number): IAutoMovieLoftViewRead.IValues {
    const reading = AutoMovieEngineLoftViewRead.values(source, station);
    if (!reading.success)
      throw new Error(`Dome parent ${parent.name}: ${humanResultReason(reading)}`);
    return reading.value;
  }
  const values: IAutoMovieLoftViewRead.IValues | null =
    fixed === null ? null : readValues(fixed.station);
  const phase: ((phase: number) => IAutoMovieLoftSectionPhase) | null =
    values === null ||
    values.extents.some((extent: number): boolean => extent === 0)
      ? null
      : humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(values));
  function read(parameter: number): IContactReadResult {
    const point: [number, number, number] = dome.origin.map(
      (value: number, i: number): number =>
        value + parameter * dome.outward[i]!,
    ) as [number, number, number];
    const known: number | undefined = parameters.get(parameter);
    const host: IAutoMovieHumanHeadDomeHost.IHost =
      fixed !== null
        ? { ...fixed, point, parameter }
        : known === undefined
          ? { ...humanHeadDomeHostLocate(parent, source, point), parameter }
          : {
              part: parent,
              source,
              point,
              station: known,
              frame: parent.axis.at(known),
              parameter,
            };
    if (
      Math.hypot(
        ...host.frame.u.map(
          (value: number, i: number): number => value - first.u[i]!,
        ),
        ...host.frame.v.map(
          (value: number, i: number): number => value - first.v[i]!,
        ),
      ) > 1e-9
    )
      throw new Error(
        `Dome parent ${parent.name} has nonparallel contact planes`,
      );
    if (
      Math.abs(
        dot(
          point.map(
            (value: number, i: number): number =>
              value - host.frame.origin[i]!,
          ),
        ),
      ) > 1e-8
    )
      throw new Error(
        `Dome ${dome.name} contact has no resolved original parent plane`,
      );
    const inputs: IAutoMovieLoftViewRead.IValues =
      values ?? readValues(host.station);
    const local: [number, number] = [host.frame.u, host.frame.v].map(
      (axis: [number, number, number]): number =>
        axis.reduce(
          (sum: number, x: number, i: number): number =>
            sum + x * (point[i]! - host.frame.origin[i]!),
          0,
        ),
    ) as [number, number];
    if (inputs.extents.every((extent: number): boolean => extent === 0))
      return { host, residual: Math.hypot(...local), regular: false };
    if (inputs.extents.some((extent: number): boolean => extent === 0))
      throw new Error(`Dome ${dome.name} reached a singular parent section`);
    const native: IAutoMovieLoftSectionPhase = (phase ?? humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(inputs)))(
      Math.atan2(local[1], local[0]),
    );
    return {
      host,
      residual: Math.hypot(...local) - Math.hypot(...native.p),
      regular: true,
    };
  }
  for (let index: number = 1; index < sites.length; index++) {
    let a: number = sites[index - 1]!;
    let b: number = sites[index]!;
    const start: ReturnType<typeof read> = read(a);
    const end: ReturnType<typeof read> = read(b);
    if (start.regular && start.residual === 0) return start.host;
    if (end.regular && end.residual === 0) return end.host;
    if (
      (!start.regular && start.residual === 0) ||
      (!end.regular && end.residual === 0)
    )
      throw new Error(
        `Dome ${dome.name} contact bracket reaches a point pole`,
      );
    if (start.residual > 0 === end.residual > 0) continue;
    for (let iteration: number = 0; iteration < 48; iteration++) {
      const middle: number = (a + b) / 2;
      const value: ReturnType<typeof read> = read(middle);
      if (!value.regular)
        throw new Error(`Dome ${dome.name} contact reached a point pole`);
      if (value.residual > 0 === start.residual > 0) a = middle;
      else b = middle;
    }
    const selected: ReturnType<typeof read> = read((a + b) / 2);
    if (
      selected.regular &&
      Math.abs(selected.residual) <= 1e-8
    )
      return selected.host;
    throw new Error(
      `Dome ${dome.name} regular contact residual did not resolve within 1e-8 mm`,
    );
  }
  throw new Error(
    `Dome ${dome.name} has no bracketed regular contact with original parent ${parent.name}`,
  );
}

interface IContactReadResult {
  host: IAutoMovieHumanHeadDomeHost.IHost;
  residual: number;
  regular: boolean;
}
