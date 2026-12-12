import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionProfileGrid,
  IAutoMovieConstructionProfileLoop,
  IAutoMovieGeometryError,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { CREATE_CONSTRUCTION_PROFILE_GRID_CELLS } from "./CREATE_CONSTRUCTION_PROFILE_GRID_CELLS";
import { CREATE_CONSTRUCTION_PROFILE_GRID_DEPTH } from "./CREATE_CONSTRUCTION_PROFILE_GRID_DEPTH";
import { createConstructionProfileGridDeviation } from "./createConstructionProfileGridDeviation";
import { createConstructionProfileGridInterleave } from "./createConstructionProfileGridInterleave";
import { createConstructionProfileGridMiddle } from "./createConstructionProfileGridMiddle";
import { createConstructionProfileGridSame } from "./createConstructionProfileGridSame";

/** Grid one loop on its own, so its scratch dies before the next. */
export function createConstructionProfileGridGrid(
  prepared: IAutoMoviePreparedConstructionProfile.IPrepared,
  loop: IAutoMovieConstructionProfileLoop,
  tolerance: number,
): IAutoMovieResult<IAutoMovieConstructionProfileGrid.IGrid, IAutoMovieGeometryError, null> {
  const first: number = 1000 * loop.domain.start;
  const last: number = 1000 * loop.domain.end;
  const poles: number[] =
    loop.pole === "both"
      ? [first, last]
      : loop.pole === "bottom"
        ? [first]
        : loop.pole === "top"
          ? [last]
          : [];
  const middle = createConstructionProfileGridMiddle(first, last);
  if (!middle.success) return middle;
  let stations: number[] = poles.length > 0 ? [first, middle.value, last] : [first, last];
  if (poles.length === 2) {
    const subdivisions = createConstructionProfileGridInterleave(stations);
    if (!subdivisions.success) return subdivisions;
    stations = subdivisions.value;
  }
  const phases: Map<string, number[]> = new Map();
  for (const piece of loop.pieces) {
    const start: number = piece.direction === 1 ? piece.clock.start : piece.clock.end;
    const scale: number = piece.direction * (piece.clock.end - piece.clock.start);
    const marks: Set<number> = new Set(
      prepared.surfaces.get(piece.id)!.period === undefined
        ? [0, 1]
        : [0, 0.25, 0.5, 0.75, 1],
    );
    for (const guide of prepared.definition.guides)
      if (guide.piece === piece.id) marks.add((guide.clock - start) / scale);
    phases.set(
      piece.id,
      [...marks].sort((a: number, b: number): number => a - b),
    );
  }
  const cache: Map<number, Map<string, Map<number, AutoMovieVector3Tuple>>> = new Map();

  /** Read a piece's world point, caching copies of successful readings. */
  function sample(piece: string, station: number, phase: number): IAutoMovieResult<null, IAutoMovieGeometryError> {
    let row: Map<string, Map<number, AutoMovieVector3Tuple>> | undefined = cache.get(
      station,
    );
    if (row === undefined) {
      row = new Map();
      cache.set(station, row);
    }
    let curve: Map<number, AutoMovieVector3Tuple> | undefined = row.get(
      piece,
    );
    if (curve === undefined) {
      curve = new Map();
      row.set(piece, curve);
    }
    if (!curve.has(phase)) {
      const owner: IAutoMovieSolidSurface = prepared.surfaces.get(piece)!;
      const point = owner.point?.(station, phase);
      if (point === undefined)
        return refuseGeometry("surface", "Original profile grid has no Point0.", {
          path: `pieces.${piece}.point`,
          value: { station, phase },
        });
      if (!point.success) return point;
      curve.set(phase, [...point.value]);
    }
    return { success: true, value: null };
  }

  /** Read a point admitted in the current grid's sample pass. */
  function at(piece: string, station: number, phase: number): AutoMovieVector3Tuple {
    return cache.get(station)!.get(piece)!.get(phase)!;
  }

  for (let level: number = 0; level <= CREATE_CONSTRUCTION_PROFILE_GRID_DEPTH; level++) {
    const stationSamples = createConstructionProfileGridInterleave(stations);
    if (!stationSamples.success) return stationSamples;
    const sampleStations: number[] = stationSamples.value;
    const samples: Map<string, number[]> = new Map();
    for (const [key, values] of phases) {
      const phaseSamples = createConstructionProfileGridInterleave(values);
      if (!phaseSamples.success) return phaseSamples;
      samples.set(key, phaseSamples.value);
    }
    if (
      (stations.length - 1) *
        [...phases.values()].reduce(
          (sum: number, values: number[]): number => sum + values.length - 1,
          0,
        ) >
      CREATE_CONSTRUCTION_PROFILE_GRID_CELLS
    )
      return refuseGeometry(
        "mesh",
        "Original profile grid exceeds its declared cell-work limit.",
        { path: `loops.${loop.id}.grid`, value: { stations: stations.length, phases } },
      );
    for (const station of sampleStations)
      for (const piece of loop.pieces)
        for (const phase of samples.get(piece.id)!) {
          const point = sample(piece.id, station, phase);
          if (!point.success) return point;
        }

    // These checks observe every sampled source row, without turning finite observations into a topology proof.
    for (const station of sampleStations) {
      for (let i: number = 0; i < loop.pieces.length; i++)
        if (!createConstructionProfileGridSame(
          at(loop.pieces[i]!.id, station, 1),
          at(loop.pieces[(i + 1) % loop.pieces.length]!.id, station, 0),
        ))
          return refuseGeometry(
            "construction",
            "Original loop has a mismatched boundary in its actual grid.",
            { path: `loops.${loop.id}.grid`, value: { station, piece: loop.pieces[i]!.id } },
          );
      if (poles.includes(station)) {
        const point: AutoMovieVector3Tuple = at(
          loop.pieces[0]!.id,
          station,
          0,
        );
        for (const piece of loop.pieces)
          for (const phase of samples.get(piece.id)!)
            if (!createConstructionProfileGridSame(point, at(piece.id, station, phase)))
              return refuseGeometry(
                "construction",
                "Declared profile pole is not an actual point collapse at a queried original clock.",
                { path: `loops.${loop.id}.pole`, value: { station, phase, piece: piece.id } },
              );
      }
    }
    const nextStations: Set<number> = new Set(stations);
    const nextPhases: Map<string, Set<number>> = new Map();
    for (const [key, values] of phases) nextPhases.set(key, new Set(values));
    let changed: boolean = false;
    for (const piece of loop.pieces) {
      const values: number[] = phases.get(piece.id)!;
      for (let i: number = 1; i < stations.length; i++)
        for (let j: number = 1; j < values.length; j++) {
          const a: number = stations[i - 1]!;
          const b: number = stations[i]!;
          const c: number = values[j - 1]!;
          const d: number = values[j]!;
          const u: number = sampleStations[2 * i - 1]!;
          const v: number = samples.get(piece.id)![2 * j - 1]!;
          const centre: AutoMovieVector3Tuple = at(piece.id, u, v);
          const stationError: number = Math.max(
            ...[c, v, d].map((phase: number): number =>
              createConstructionProfileGridDeviation(
                at(piece.id, u, phase),
                at(piece.id, a, phase),
                at(piece.id, b, phase),
              ),
            ),
          );
          const phaseError: number = Math.max(
            ...[a, u, b].map((station: number): number =>
              createConstructionProfileGridDeviation(
                at(piece.id, station, v),
                at(piece.id, station, c),
                at(piece.id, station, d),
              ),
            ),
          );
          const diagonal: number = Math.max(
            createConstructionProfileGridDeviation(
              centre,
              at(piece.id, a, c),
              at(piece.id, b, d),
            ),
            createConstructionProfileGridDeviation(
              centre,
              at(piece.id, a, d),
              at(piece.id, b, c),
            ),
          );
          const cross: boolean =
            diagonal > tolerance &&
            stationError <= tolerance &&
            phaseError <= tolerance;
          if (stationError > tolerance || cross) {
            nextStations.add(u);
            changed = true;
          }
          if (phaseError > tolerance || cross) {
            nextPhases.get(piece.id)!.add(v);
            changed = true;
          }
        }
    }
    if (!changed)
      return {
        success: true,
        value: {
          loop,
          stations: stations.filter(
            (station: number): boolean => !poles.includes(station),
          ),
          phases,
        },
      };
    stations = [...nextStations].sort((a: number, b: number): number => a - b);
    for (const [key, values] of nextPhases)
      phases.set(
        key,
        [...values].sort((a: number, b: number): number => a - b),
      );
  }
  return refuseGeometry(
    "mesh",
    "Original profile tessellation cannot meet its sampled chord criterion within the declared refinement limit.",
    { path: `loops.${loop.id}.grid`, value: tolerance },
  );
}
