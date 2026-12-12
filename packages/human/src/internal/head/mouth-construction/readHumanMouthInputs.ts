import type {
  IAutoMovieHumanMouthConstruction,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { HUMAN_MOUTH_PRIOR_CAVITY } from "../mouth-prior/HUMAN_MOUTH_PRIOR_CAVITY";
import { HUMAN_MOUTH_PRIOR_JAW_CENTRE } from "../mouth-prior/HUMAN_MOUTH_PRIOR_JAW_CENTRE";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import type { IHumanMouthConstructionParams } from "./IHumanMouthConstructionParams";
import type { IHumanMouthPlacement } from "./IHumanMouthPlacement";
import type { IHumanMouthValleyRow } from "./IHumanMouthValleyRow";

/**
 * Read the mouth's inputs from the host skin the lips lie on.
 *
 * The lips' contact line is the skin's valley between them: at each lateral
 * place, the height where the skin lies furthest back, found by a scan and a
 * golden-section search on the host surface. Labrale superius is the upper
 * lip's most forward midline point between it and the subnasale; the menton is the host's median
 * front at its station, and the cervical point the head's landmark. The gonion's forward place is set so the tongue's
 * back stands where MetaHuman's root does in the globe-stomion frame
 * (`HUMAN_MOUTH_PRIOR_CAVITY.root`), and the jaw's centre of rotation where
 * MetaHuman's does in the same frame (`HUMAN_MOUTH_PRIOR_JAW_CENTRE`).
 *
 * @param placed The head's landmarks and host chart.
 * @param surface The host's surface, station mm and phase radians.
 * @param params The construction's parameters.
 * @returns The inputs, and the valley from the midline to the cheilion.
 */
export function readHumanMouthInputs(
  placed: IHumanMouthPlacement,
  surface: IAutoMovieSolidSurface,
  params: IHumanMouthConstructionParams,
): {
  inputs: IAutoMovieHumanMouthConstruction.IInputs;
  valley: IHumanMouthValleyRow[];
} {
  const stomion: readonly number[] = placed.point("stomion");
  const width: number = placed.point("cheilion")[2];
  if (!(width > 0)) throw new Error("mouth requires a cheilion on +Z");

  // The skin point at a height and a lateral place: Newton's method on the
  // host chart from a seed, solving the point's height and lateral place.
  function project(
    y: number,
    z: number,
    seed: readonly [number, number],
  ): { x: number; station: number; phase: number } {
    let [s, p] = seed;
    for (let i: number = 0; i < 40; ++i) {
      const j: IAutoMovieSolidSurface.IJet = surface.jet(s, p);
      const dy: number = j.p[1] - y;
      const dz: number = j.p[2] - z;
      if (Math.hypot(dy, dz) < 1e-10) return { x: j.p[0], station: s, phase: p };
      const det: number = j.u[1] * j.v[2] - j.u[2] * j.v[1];
      if (det === 0) break;
      s -= (dy * j.v[2] - dz * j.v[1]) / det;
      p -= (j.u[1] * dz - j.u[2] * dy) / det;
    }
    throw new Error(`mouth found no host point at height ${y} and side ${z}`);
  }
  function seedOf(y: number, z: number): [number, number] {
    const c = placed.chart([stomion[0]!, y, z]);
    return [c.station, Math.atan2(c.v, c.u)];
  }

  // The valley at a lateral place, searched about a neighbour's height.
  function valleyAt(
    z: number,
    near: number,
    seed: readonly [number, number],
  ): IHumanMouthValleyRow {
    const back = (y: number): number => project(y, z, seed).x;
    const step: number = 0.2;
    let best: number = near;
    let least: number = Infinity;
    for (
      let y: number = near - params.valleyReachMm;
      y <= near + params.valleyReachMm;
      y += step
    ) {
      const x: number = back(y);
      if (x < least) {
        least = x;
        best = y;
      }
    }
    const y: number = golden(back, best - step, best + step, -1);
    const q = project(y, z, seed);
    return { z, y, x: q.x, station: q.station, phase: q.phase };
  }
  const valley: IHumanMouthValleyRow[] = [];
  let near: number = stomion[1]!;
  let seed: readonly [number, number] = seedOf(stomion[1]!, 0);
  for (let k: number = 0; k <= params.contactSamples; ++k) {
    const row: IHumanMouthValleyRow = valleyAt(
      (width * k) / params.contactSamples,
      near,
      seed,
    );
    valley.push(row);
    near = row.y;
    seed = [row.station, row.phase];
  }
  const middle: IHumanMouthValleyRow = valley[0]!;
  function contact(u: number): number {
    const f: number = Math.min(1, Math.abs(u)) * params.contactSamples;
    const i: number = Math.min(params.contactSamples - 1, Math.floor(f));
    const t: number = f - i;
    return valley[i]!.y * (1 - t) + valley[i + 1]!.y * t;
  }
  function front(y: number, z: number): number {
    return project(y, z, seedOf(y, z)).x;
  }

  // Labrale superius: the upper lip's most forward midline point between
  // the stomion and the subnasale, scanned and then refined.
  const midline: readonly [number, number] = [middle.station, middle.phase];
  const ahead = (y: number): number => project(y, 0, midline).x;
  const subnasale: number = placed.point("subnasale")[1];
  const pitch: number = 0.25;
  let labrale: number = middle.y;
  let most: number = -Infinity;
  for (let y: number = middle.y; y <= subnasale; y += pitch) {
    const x: number = ahead(y);
    if (x > most) {
      most = x;
      labrale = y;
    }
  }
  labrale = golden(ahead, labrale - pitch, labrale + pitch, 1);
  const chin: readonly number[] = surface.jet(params.mentonStationMm, 0).p;
  const cervical: readonly number[] = placed.point("cervical");

  // The tongue's root and the jaw's centre in the globe-stomion frame, `(x,
  // y)` in the midsagittal plane.
  const globe: readonly number[] = placed.point("globe");
  const e: [number, number] = [middle.x - globe[0]!, middle.y - globe[1]!];
  const [a, b] = HUMAN_MOUTH_PRIOR_CAVITY.root;
  const root: number = middle.x + a * e[0] - b * e[1];
  const [ja, jb] = HUMAN_MOUTH_PRIOR_JAW_CENTRE;
  const jaw: [number, number] = [
    middle.x + ja * e[0] - jb * e[1],
    middle.y + ja * e[1] + jb * e[0],
  ];
  return {
    inputs: {
      stomion: middle.y,
      width,
      upper: labrale - middle.y,
      lower: middle.y - placed.point("labraleInferius")[1],
      gap: 0,
      subnasale,
      menton: [chin[0]!, chin[1]!],
      cervical: [cervical[0]!, cervical[1]!],
      sex: params.sex,
      gonion: root - HUMAN_MOUTH_PRIOR_MUCOSA,
      jaw,
      contact,
      front,
    },
    valley,
  };
}

/**
 * The argument of a unimodal function's extreme on an interval by
 * golden-section search to a nanometre: its least value for `sense = -1`,
 * its greatest for `sense = 1`.
 */
function golden(
  f: (x: number) => number,
  low: number,
  high: number,
  sense: 1 | -1,
): number {
  const r: number = (Math.sqrt(5) - 1) / 2;
  let a: number = low;
  let b: number = high;
  let c: number = b - r * (b - a);
  let d: number = a + r * (b - a);
  let fc: number = sense * f(c);
  let fd: number = sense * f(d);
  while (b - a > 1e-6) {
    if (fc > fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - r * (b - a);
      fc = sense * f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + r * (b - a);
      fd = sense * f(d);
    }
  }
  return (a + b) / 2;
}
