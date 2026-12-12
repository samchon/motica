import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
  AutoMovieEngineNaturalSpline,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionView,
  IAutoMovieHumanHeadEarFrame,
  IAutoMovieHumanHeadEarPlate,
  IAutoMovieHumanHeadLayout,
  IAutoMovieLoftViewSource,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadMassPartSideAt } from "../head-mass-part/humanHeadMassPartSideAt";
import { HUMAN_HEAD_PRIOR_PRIOR } from "../head-prior/HUMAN_HEAD_PRIOR_PRIOR";
import { humanHeadSourceAxisOf } from "../head-source-axis/humanHeadSourceAxisOf";
import { humanHeadTreeSource } from "../head-tree/humanHeadTreeSource";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Author the plate and its named source/scalp endpoints together.
 *
 * @evidence contracts/common.md#principled-implementation Constructs c-j as B*q, with q perpendicular to the independently closed sa-sba chord; places p2 from the identical head source on a declared lateral line.
 * @evidence contracts/common.md#clear-and-simple-design Axis coordinates and support records are the authoritative original curves, evaluated through the engine owner.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Never identifies a tilted-axis pole with a world-height extremum or treats a local vector projection as a scalp distance.
 * @evidence contracts/common.md#meaningful-documentation States horizontal authoring, cross-station measurement and retained fairing conventions.
 * @evidence contracts/performance.md#efficient-algorithms Fixed named-input interpolation and linear section assembly/admission follow two original scalp reads at their owners' costs. Deferred section/guide queries retain prepared scalar/axis lookup costs and fixed native-quarter work.
 * @evidence contracts/performance.md#reuse-equivalent-work One prepared original width serves each point reader.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Source closures belong to the returned plate and are released with it.
 */
export function humanHeadEarPlateOf(
  plan: IAutoMovieHumanHeadLayout,
  mass: IAutoMovieViewPart,
  f: IAutoMovieHumanHeadEarFrame.IFrame,
  side: string,
): IAutoMovieHumanHeadEarPlate.IOutput {
  const beta: number = Math.atan2(f.protrusion, f.breadth);
  const q: [number, number, number] = f.b.map(
    (v: number, i: number): number =>
      -Math.cos(beta) * v + Math.sin(beta) * f.n[i]!,
  ) as [number, number, number];
  const horizontal: [number, number, number] = q.map(
    (v: number, i: number): number => v - (q[1] * f.a[i]!) / f.a[1],
  ) as [number, number, number];
  const run: number = Math.hypot(horizontal[0], horizontal[2]);
  if (run <= 0 || f.a[1] <= 0)
    throw new Error("Ear c-j has no horizontal source run");
  const across: [number, number, number] = [
    horizontal[0] / run,
    0,
    horizontal[2] / run,
  ];
  const normal: [number, number, number] = [across[2], 0, -across[0]];
  const low: number = f.bottom;
  const high: number = f.top;
  const attachment: number =
    high - HUMAN_HEAD_PRIOR_PRIOR.ear.topFree * (high - low);
  const posterior: number = attachment + f.breadth * q[1];
  const tragion: number = plan.landmarks.tragion[1];
  function rootX(y: number): number {
    return plan.landmarks.tragion[0] + ((y - tragion) * f.a[0]) / f.a[1];
  }
  const c: [number, number, number] = humanHeadMassPartSideAt(
    mass,
    attachment,
    rootX(attachment),
    f.sign,
  );
  const tragalRun: number = Math.hypot(f.breadth, f.protrusion) * run;
  const scalp: [number, number, number] = humanHeadMassPartSideAt(
    mass,
    tragion,
    rootX(tragion) + tragalRun * across[0],
    f.sign,
  );
  const named: [number, string][] = [
    [low, "subaurale"],
    [tragion, "tragal.rim"],
    [posterior, "posterior.j"],
    [attachment, "otobasion.superius"],
    [high, "superaurale"],
  ];
  named.sort((a: [number, string], b: [number, string]): number => a[0] - b[0]);
  if (
    named[0]![0] !== low ||
    named.at(-1)![0] !== high ||
    named.some(
      (p: [number, string], i: number): boolean =>
        i > 0 && p[0] <= named[i - 1]![0],
    )
  )
    throw new Error(
      "Ear measurement sites do not form distinct internal source stations",
    );
  function theta(y: number): number {
    return 2 * Math.asin(Math.sqrt((y - low) / (high - low)));
  }
  const widthSites: [number, number][] = [
    [low, 0],
    [tragion, tragalRun / 2],
    [posterior, (f.breadth * run) / 2],
    [high, 0],
  ];
  widthSites.sort(
    (a: [number, number], b: [number, number]): number => a[0] - b[0],
  );
  const width: IAutoMovieNaturalCubicSpline = AutoMovieEngineNaturalSpline.create(
    widthSites.map((p: [number, number]): number => theta(p[0])),
    widthSites.map((p: [number, number]): number => p[1]),
  );
  function half(y: number): number {
    return y === low || y === high
      ? 0
      : AutoMovieEngineNaturalSpline.evaluate(width, theta(y));
  }
  const stand: number = (f.protrusion * 8.3) / 17.3;
  function rootZ(y: number): number {
    return y === tragion
      ? scalp[2] + f.sign * f.protrusion - tragalRun * across[2]
      : c[2] +
          ((y - attachment) * f.a[2]) / f.a[1] +
          (y === low || y === high ? f.sign * stand : 0);
  }
  function source(
    read: (y: number) => number,
    angle: boolean = true,
  ): IAutoMovieViewPart.IOutline {
    return ({
    knots: named.map(
      ([station, site]: [number, string]): IAutoMovieViewPart.IKnot => ({
        site,
        station,
        value: read(station),
      }),
    ),
    ...(angle
      ? { parameter: { type: "angle" as const, bottom: low, top: high } }
      : {}),
  });
  }
  const axis: IAutoMovieViewAxis.IAxis = humanHeadSourceAxisOf(
    {
      x: source((y: number): number => rootX(y) + half(y) * across[0]),
      y: source((y: number): number => y, false),
      z: source((y: number): number => rootZ(y) + half(y) * across[2]),
    },
    across,
    normal,
  );
  const sites: Set<number> = new Set(
    named.map((p: [number, string]): number => p[0]),
  );
  for (let i: number = 1; i < 24; i++)
    sites.add(low + (high - low) * Math.sin((Math.PI * i) / 48) ** 2);
  const thickness: number =
    HUMAN_HEAD_PRIOR_PRIOR.ear.rim * f.scale * plan.scale;
  const outward: number = normal.reduce(
    (sum: number, v: number, i: number): number => sum + v * f.n[i]!,
    0,
  );
  const part: IAutoMovieViewPart = {
    name: `auricle.${side}`,
    axis,
    stations: [...sites].sort((a: number, b: number): number => a - b),
    front: {
      positive: { ...source(half), range: { minimum: 0, maximum: null } },
      negative: {
        ...source((y: number): number => -half(y)),
        range: { minimum: null, maximum: 0 },
      },
    },
    // This inward carrier is an overlap allowance behind the conchal floor,
    // not a measured cartilage or skin thickness.
    side: {
      positive: source((y: number): number =>
        y === low || y === high
          ? 0
          : (thickness + (outward > 0 ? 0 : 9.65 * plan.scale)) *
            Math.sin(theta(y)),
      ),
      negative: source((y: number): number =>
        y === low || y === high
          ? 0
          : -(thickness + (outward < 0 ? 0 : 9.65 * plan.scale)) *
            Math.sin(theta(y)),
      ),
    },
    fullness: {
      kind: "shoulder",
      shoulder: {
        knots: [low, high].map(
          (station: number): IAutoMovieViewPart.IKnot => ({
            site: "auricle.ellipse",
            station,
            value: AutoMovieEngineViewSection.ELLIPSE,
          }),
        ),
      },
    },
    pole: "both",
    order: 32,
    samples: 128,
  };
  const actual: IOfActual = humanHeadTreeSource(part);
  function station(site: string): number {
    const knot: IAutoMovieViewPart.IKnot | undefined =
      actual.part.front.positive.knots.find(
        (k: IAutoMovieViewPart.IKnot): boolean => k.site === site,
      );
    if (knot === undefined)
      throw new Error(`Ear source has no named ${site} station`);
    return knot.station;
  }
  const actualLow: number = station("subaurale");
  const actualHigh: number = station("superaurale");
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(actual.part);
  if (admitted === null || !admitted.success)
    throw new Error(`Ear ${side} has no admitted original plate field`);
  const original: IAutoMovieLoftViewSource.ISource = admitted.value;
  function section(at: number): IAutoMovieHumanHeadEarPlate.ISection {
    const inputsResult = AutoMovieEngineLoftViewRead.values(original, at);
    if (!inputsResult.success)
      throw new Error(`Ear source section: ${humanResultReason(inputsResult)}`);
    const inputs = inputsResult.value;
    const jets = AutoMovieEngineLoftViewRead.jets(original, at);
    return {
      frame: actual.part.axis.at(at),
      inputs,
      jets: !jets.success ? null : jets.value,
      jetFailure: !jets.success ? humanResultReason(jets) : null,
      phase: inputs.extents.every((value: number): boolean => value === 0)
        ? null
        : humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(inputs)),
    };
  }
  return {
    ...actual,
    source: original,
    across,
    normal,
    attachment: station("otobasion.superius"),
    posterior: station("posterior.j"),
    tragion: station("tragal.rim"),
    top: actualHigh,
    bottom: actualLow,
    section,
    point: (at: number, posteriorSide: boolean): [number, number, number] => {
      const read: IAutoMovieHumanHeadEarPlate.ISection = section(at);
      if (read.phase === null) return [...read.frame.origin];
      const local: [number, number] = read.phase(
        posteriorSide ? 0 : Math.PI,
      ).p;
      return read.frame.origin.map(
        (value: number, i: number): number =>
          value + local[0] * read.frame.u[i]! + local[1] * read.frame.v[i]!,
      ) as [number, number, number];
    },
  };
}

interface IOfActual {
  part: IAutoMovieViewPart;
  view: IAutoMovieConstructionView;
}
