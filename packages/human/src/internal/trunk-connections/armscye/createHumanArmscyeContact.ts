import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewFullSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanJoinLoopCreate } from "../../attachment/join-loop/humanJoinLoopCreate";
import type { IHumanArmscyeContact } from "./IHumanArmscyeContact";
import type { IHumanArmscyeParams } from "./IHumanArmscyeParams";
import type { IHumanArmscyeRule } from "./IHumanArmscyeRule";
import { fairHumanPeriodicStations } from "./fairHumanPeriodicStations";

/**
 * Generate the closed star-shaped contact loop where an arm loft meets a
 * straight-axis level-section trunk loft, parameterized by injectable search
 * and periodic fairing controls.
 *
 * Mathematical and geometric basis (`Derived` cylindrical chart intersection
 * with `ESTIMATE` fairing bandwidth):
 * - Verifies straight-axis level-section trunk premise (`|L - (s_1 - s_0)| <= 1e-6`,
 *   constant `u`, `t . u = 0`) and maps world points into cylindrical trunk chart
 *   coordinates `(station, phase, radius)`.
 * - Locates wall intersections along each arm phase via radial signed depth
 *   `r_trunk(s, theta) - r_point` using either ring-centered or outermost
 *   bracketing + bisection, or delegates dividing-surface cuts to
 *   `humanJoinLoopCreate`.
 * - Fairs raw crossing stations around the arm phase via `fairHumanPeriodicStations`,
 *   projects onto trunk skin, checks positive winding and strict angular
 *   monotonicity (star-shapedness) about chart centroid, and interpolates
 *   normalized radial shares for `count` band columns.
 *
 * @param trunk Straight-axis level-section trunk source.
 * @param arm Ipsilateral (+Z) arm source carried inward across the contact zone.
 * @param count Column count for the returned port loop (integer >= 3).
 * @param params Injectable armscye search and fairing parameters.
 * @param rule Optional explicit search rule; defaults to `{ type: "ring", ring: params.ringMm, near: params.nearMm }`.
 * @returns Contact loop, chart seeds, max skin gap (mm), and faired arm stations (mm).
 */
export function createHumanArmscyeContact(
  trunk: IAutoMovieViewPart,
  arm: IAutoMovieViewPart,
  count: number,
  params: IHumanArmscyeParams,
  rule: IHumanArmscyeRule = {
    type: "ring",
    ring: params.ringMm,
    near: params.nearMm,
  },
): IHumanArmscyeContact {
  if (!Number.isInteger(count) || count < 3)
    throw new Error("armscye: loop column count must be an integer >= 3");
  if (!Number.isInteger(params.phases) || params.phases < 16)
    throw new Error("armscye: phases must be an integer >= 16");
  if (params.fairingSigmaRad < 0)
    throw new Error("armscye: fairingSigmaRad must be non-negative");
  if (params.bracketStepMm <= 0 || params.outermostStepMm <= 0)
    throw new Error("armscye: search step sizes must be positive");
  if (
    !Number.isInteger(params.bisectionIterations) ||
    params.bisectionIterations < 1
  )
    throw new Error("armscye: bisectionIterations must be a positive integer");

  if (rule.type === "surface")
    return humanJoinLoopCreate(trunk, arm, count, rule.side);

  const host: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(trunk));
  const part: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(arm));

  if (rule.type === "ring") {
    if (rule.near <= 0)
      throw new Error("armscye: ring search near width must be positive");
    if (part.domain[0] > rule.ring - rule.near)
      throw new Error(
        "armscye: the arm's face starts at " +
          part.domain[0] +
          " mm, past the contact's reach",
      );
  } else if (rule.within <= 0) {
    throw new Error("armscye: outermost search span must be positive");
  }

  const foot: IAutoMovieLoftSectionFrame = trunk.axis.at(host.domain[0]);
  const head: IAutoMovieLoftSectionFrame = trunk.axis.at(host.domain[1]);
  const along: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    head.origin,
    foot.origin,
  );
  const length: number = Math.hypot(along[0], along[1], along[2]);
  const tangent: AutoMovieVector3Tuple = [
    along[0] / length,
    along[1] / length,
    along[2] / length,
  ];
  const uDrift: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    head.u,
    foot.u,
  );
  if (
    Math.abs(length - (host.domain[1] - host.domain[0])) > 1e-6 ||
    Math.hypot(uDrift[0], uDrift[1], uDrift[2]) > 1e-9 ||
    Math.abs(AutoMovieEngineSolidVector.dot(tangent, foot.u)) > 1e-9
  )
    throw new Error(
      "armscye: the trunk's path is not straight with level sections",
    );

  function chart(p: Readonly<AutoMovieVector3Tuple>): [number, number, number] {
    const q: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      p,
      foot.origin,
    );
    const qu: number = AutoMovieEngineSolidVector.dot(q, foot.u);
    const qv: number = AutoMovieEngineSolidVector.dot(q, foot.v);
    return [
      host.domain[0] + AutoMovieEngineSolidVector.dot(q, tangent),
      Math.atan2(qv, qu),
      Math.hypot(qu, qv),
    ];
  }

  function skin(station: number, phase: number): number {
    const q: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      humanCalibratedValue(host.point(station, phase)),
      trunk.axis.at(station).origin,
    );
    return Math.hypot(
      AutoMovieEngineSolidVector.dot(q, foot.u),
      AutoMovieEngineSolidVector.dot(q, foot.v),
    );
  }

  function depth(p: Readonly<AutoMovieVector3Tuple>): number {
    const [station, phase, radius]: [number, number, number] = chart(p);
    return station < host.domain[0] || station > host.domain[1]
      ? -radius
      : skin(station, phase) - radius;
  }

  const phases: number = params.phases;

  function searchOutermost(outermost: number): number[] {
    const from: number = part.domain[0];
    const step: number = params.outermostStepMm;
    const found: (number | null)[] = Array.from(
      { length: phases },
      (_: unknown, j: number): number | null => {
        const phase: number = (2 * Math.PI * j) / phases;
        function at(s: number): number {
          return depth(humanCalibratedValue(part.point(s, phase)));
        }
        let station: number | null = null;
        let previous: number = at(from);
        for (let s: number = from + step; s <= from + outermost; s += step) {
          const d: number = at(s);
          if (previous > 0 && d <= 0) {
            let lo: number = s - step;
            let hi: number = s;
            for (let i: number = 0; i < params.bisectionIterations; ++i) {
              const middle: number = (lo + hi) / 2;
              if (at(middle) > 0) lo = middle;
              else hi = middle;
            }
            station = (lo + hi) / 2;
          }
          previous = d;
        }
        return station;
      },
    );
    if (found.every((s: number | null): boolean => s === null))
      throw new Error(
        "armscye: the arm's face never leaves the trunk within " +
          outermost +
          " mm",
      );
    return found.map((_: number | null, j: number): number => {
      for (let d: number = 0; d < phases; ++d)
        for (const k of [j + d, j - d]) {
          const near: number | null = found[(k + phases) % phases]!;
          if (near !== null) return near;
        }
      throw new Error("armscye: no phase holds a station");
    });
  }

  function searchAroundRing(ring: number, near: number): number[] {
    const stepMm: number = params.bracketStepMm;
    return Array.from({ length: phases }, (_: unknown, j: number): number => {
      const phase: number = (2 * Math.PI * j) / phases;
      function at(s: number): number {
        return depth(humanCalibratedValue(part.point(s, phase)));
      }
      for (let step: number = stepMm; step <= near; step += stepMm)
        for (const s of [ring - step, ring + step]) {
          let lo: number = s < ring ? s : s - stepMm;
          let hi: number = s < ring ? s + stepMm : s;
          if (at(lo) * at(hi) > 0) continue;
          for (let i: number = 0; i < params.bisectionIterations; ++i) {
            const middle: number = (lo + hi) / 2;
            if (at(lo) * at(middle) <= 0) hi = middle;
            else lo = middle;
          }
          return (lo + hi) / 2;
        }
      return ring;
    });
  }

  const raw: number[] =
    rule.type === "outermost"
      ? searchOutermost(rule.within)
      : searchAroundRing(rule.ring, rule.near);
  const stations: number[] = fairHumanPeriodicStations(
    raw,
    params.fairingSigmaRad,
  );

  let gap: number = 0;
  const points: [number, number][] = stations.map(
    (station: number, j: number): [number, number] => {
      const p: AutoMovieVector3Tuple = humanCalibratedValue(part.point(
        station,
        (2 * Math.PI * j) / phases,
      ));
      const [s, t]: [number, number, number] = chart(p);
      const q: AutoMovieVector3Tuple = humanCalibratedValue(host.point(s, t));
      gap = Math.max(gap, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      return [s, t];
    },
  );

  const centre: [number, number] = [
    points.reduce((sum: number, p: [number, number]): number => sum + p[0], 0) /
      phases,
    points.reduce((sum: number, p: [number, number]): number => sum + p[1], 0) /
      phases,
  ];
  const semi: [number, number] = [
    Math.max(
      ...points.map((p: [number, number]): number => Math.abs(p[0] - centre[0])),
    ),
    Math.max(
      ...points.map((p: [number, number]): number => Math.abs(p[1] - centre[1])),
    ),
  ];
  if (semi[0] <= 0 || semi[1] <= 0 || semi[1] >= Math.PI)
    throw new Error(
      "armscye: the loop's half extents on the trunk's chart are " +
        semi.join(" mm and ") +
        " rad",
    );

  const polar: IPolarSample[] = points.map(
    (p: [number, number], j: number): IPolarSample => {
      const x: number = (p[0] - centre[0]) / semi[0];
      const y: number = (p[1] - centre[1]) / semi[1];
      return { clock: Math.atan2(y, x), share: Math.hypot(x, y), j };
    },
  );

  const turn: number = polar.reduce(
    (sum: number, p: IPolarSample, j: number): number => {
      const d: number = p.clock - polar[(j + phases - 1) % phases]!.clock;
      return sum + Math.atan2(Math.sin(d), Math.cos(d));
    },
    0,
  );
  const way: number = turn > 0 ? 1 : -1;
  const back: number = polar.filter((p: IPolarSample, j: number): boolean => {
    const d: number = p.clock - polar[(j + phases - 1) % phases]!.clock;
    return way * Math.atan2(Math.sin(d), Math.cos(d)) <= 0;
  }).length;
  if (Math.abs(Math.abs(turn) - 2 * Math.PI) > 1e-6 || back > 0)
    throw new Error(
      "armscye: the loop is not star-shaped about its centre on the trunk's chart (" +
        back +
        " of " +
        phases +
        " steps turn back)",
    );

  const sense: 1 | -1 = 1;
  const sorted: IPolarSample[] = polar
    .map(
      (p: IPolarSample): IPolarSample => ({
        ...p,
        clock: (((sense * p.clock) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
      }),
    )
    .sort((a: IPolarSample, b: IPolarSample): number => a.clock - b.clock);

  function sampleAt(clock: number): IClockSample {
    const k: number = sorted.findIndex(
      (p: IPolarSample): boolean => p.clock >= clock,
    );
    const a: IPolarSample = sorted[(k <= 0 ? sorted.length : k) - 1]!;
    const b: IPolarSample = sorted[k < 0 ? 0 : k]!;
    const span: number =
      (((b.clock - a.clock) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const share: number =
      span === 0
        ? a.share
        : a.share +
          ((b.share - a.share) *
            ((((clock - a.clock) % (2 * Math.PI)) + 2 * Math.PI) %
              (2 * Math.PI))) /
            span;
    return { share, j: b.j };
  }

  const shape: number[] = Array.from(
    { length: count },
    (_: unknown, k: number): number =>
      sampleAt((2 * Math.PI * k) / count).share,
  );
  const first: IClockSample = sampleAt(0);
  return {
    loop: {
      centre: { station: centre[0] / 1000, phase: centre[1] },
      semi: {
        stationMetres: semi[0] / 1000,
        phaseRadians: semi[1],
      },
      sense,
      shape,
    },
    part: {
      station: stations[first.j]! / 1000,
      phase: (2 * Math.PI * first.j) / phases,
    },
    host: {
      station: (centre[0] + first.share * semi[0]) / 1000,
      phase: centre[1],
    },
    gap,
    stations,
  };
}

interface IPolarSample {
  readonly clock: number;
  readonly share: number;
  readonly j: number;
}

interface IClockSample {
  readonly share: number;
  readonly j: number;
}
