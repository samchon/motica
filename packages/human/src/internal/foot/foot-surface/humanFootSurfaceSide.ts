import {
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  AutoMovieHumanSide,
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanFootPath,
  IAutoMovieHumanFootSurface,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanFootPath } from "../foot-path/humanFootPath";
import { humanFootPathMinimum } from "../foot-path/humanFootPathMinimum";
import type { IHumanFootSurfaceLandmark } from "./IHumanFootSurfaceLandmark";
import { humanFootSurfaceCrossing } from "./humanFootSurfaceCrossing";

/**
 * Prepare rising source stations; each ball is the closest retained plantar
 * sample below its own MTP.
 */
export function humanFootSurfaceSide(
  body: IAutoMovieHumanBodyCalibration,
  scale: number,
  own: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieHumanFootSurface.ISide, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  function unit(vector: AutoMovieVector3Tuple): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    const length: number = Math.hypot(...vector);
    if (length <= 1e-12)
      return {
        ...humanResultFailure(
          "Foot exterior requires a nondegenerate anatomical axis",
          `foot.${own}.axis`, vector, "a nondegenerate anatomical axis",
        ),
        warnings,
      };
    return { success: true, value: [vector[0] / length, vector[1] / length, vector[2] / length] };
  }
  function joint(
    name: "Foot" | "Midfoot" | "HalluxProximal" | "Toe5Proximal",
  ): IAutoMovieHumanCalibrationBone {
    const found: IAutoMovieHumanCalibrationBone | undefined =
      body.skeleton!.find(
        (bone: IAutoMovieHumanCalibrationBone): boolean =>
          bone.bone === `${own}${name}`,
      );
    if (found === undefined)
      throw new Error(`Foot exterior lacks ${own}${name}`);
    return found;
  }
  function chain(name: IAutoMovieHumanFootSurface.Chain): IAutoMovieLoftChain {
    const found: IAutoMovieLoftChain | undefined = body.chains.find(
      (item: IAutoMovieLoftChain): boolean => item.name === name,
    );
    if (found === undefined) throw new Error(`Foot exterior lacks ${name}`);
    return found;
  }
  const foot: IAutoMovieLoftChain = chain(`foot.${own}`);
  const ankleBone: IAutoMovieHumanCalibrationBone = joint("Foot");
  const ankle: AutoMovieVector3Tuple = ankleBone.position;
  const ball: AutoMovieVector3Tuple = ankleBone.toward;
  const axis: ReturnType<typeof unit> = unit([
    ball[0] - ankle[0],
    0,
    ball[2] - ankle[2],
  ]);
  if (!axis.success) return axis;
  const forward: AutoMovieVector3Tuple = axis.value;
  function along(point: AutoMovieVector3Tuple): number {
    return AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(point, ankle),
      forward,
    );
  }
  const crossing: ReturnType<typeof humanFootSurfaceCrossing> =
    humanFootSurfaceCrossing(foot, along, along(joint("Midfoot").position));
  if (!crossing.success) return crossing;
  if (crossing.warnings !== undefined) warnings.push(...crossing.warnings);
  const split: number = crossing.value;
  const hind: IAutoMovieHumanFootPath.IAddress[] = foot.layers
    .filter((layer: IAutoMovieLoftChain.ILayer): boolean => layer.y < split)
    .map(
      (layer: IAutoMovieLoftChain.ILayer): IAutoMovieHumanFootPath.IAddress => ({
        chain: foot,
        station: layer.y,
      }),
    );
  const seam: IAutoMovieHumanFootPath.IAddress = { chain: foot, station: split };
  hind.push(seam);
  const front: IAutoMovieHumanFootPath.IAddress[] = [
    seam,
    ...foot.layers
      .filter((layer: IAutoMovieLoftChain.ILayer): boolean => layer.y > split)
      .map(
        (layer: IAutoMovieLoftChain.ILayer): IAutoMovieHumanFootPath.IAddress => ({
          chain: foot,
          station: layer.y,
        }),
      ),
  ];

  // Each measurement needs its complete search. An interrupted minimum is
  // still a valid sample, but cannot certify a foot support landmark.
  function lowest(
    paths: readonly IAutoMovieHumanFootPath.IAddress[],
    objective: IAutoMovieHumanFootPath.MinimumScore,
  ): IAutoMovieResult<IHumanFootSurfaceLandmark, IAutoMovieGeometryError, null> {
    let best: IHumanFootSurfaceLandmark | undefined;
    for (const [index, address] of paths.entries()) {
      const result: ReturnType<typeof humanFootPathMinimum> =
        humanFootPathMinimum(address, objective);
      if (result.warnings !== undefined) warnings.push(...result.warnings);
      if (!result.success) return { ...result, value: null, warnings };
      if (best === undefined || result.value.score < best.result.score)
        best = { path: index, result: result.value };
    }
    if (best === undefined) throw new Error(`Canonical ${own} foot has no source paths`);
    return { success: true, value: best };
  }
  const heel: ReturnType<typeof lowest> = lowest(hind,
    (point: AutoMovieVector3Tuple): number => along(point) <= 0 ? point[1] : Infinity,
  );
  if (!heel.success) return heel;
  if (along(heel.value.result.point) > 0)
    return {
      ...humanResultFailure(
        `Canonical ${own} foot has no posterior plantar sample`,
        `foot.${own}.heel`, heel.value.result.point, "a plantar point behind the ankle",
      ),
      warnings,
    };
  function plantar(centre: AutoMovieVector3Tuple): ReturnType<typeof lowest> {
    const chosen: ReturnType<typeof lowest> = lowest(front, (point: AutoMovieVector3Tuple): number => {
      if (point[1] > centre[1]) return Infinity;
      const v: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(point, centre);
      return AutoMovieEngineSolidVector.dot(v, v);
    });
    if (!chosen.success || chosen.value.result.point[1] <= centre[1]) return chosen;
    return {
      ...humanResultFailure(
        `Canonical ${own} foot lacks plantar metatarsal samples`,
        `foot.${own}.ball`, centre, "a plantar sample below the metatarsal",
      ),
      warnings,
    };
  }
  const inside: ReturnType<typeof plantar> = plantar(joint("HalluxProximal").position);
  if (!inside.success) return inside;
  const outside: ReturnType<typeof plantar> = plantar(joint("Toe5Proximal").position);
  if (!outside.success) return outside;
  const medialPath: number = inside.value.path;
  const lateralPath: number = outside.value.path;
  const medial: IAutoMovieHumanFootPath.IMinimum = inside.value.result;
  const lateral: IAutoMovieHumanFootPath.IMinimum = outside.value.result;
  const heelResult: IHumanFootSurfaceLandmark = heel.value;

  // Retain the canonical posterior/lateral footprint extrema as real vertices;
  // coarse phase spacing must not silently shorten or narrow the source foot.
  const extrema: IAutoMovieHumanFootPath.IMinimum[] = [];
  const all: IAutoMovieHumanFootPath.IAddress[] = [...hind, ...front.slice(1)];
  for (const objective of [
    along,
    (point: AutoMovieVector3Tuple): number => point[2],
    (point: AutoMovieVector3Tuple): number => -point[2],
  ]) {
    const best: ReturnType<typeof lowest> = lowest(all, objective);
    if (!best.success) return best;
    extrema.push(best.value.result);
  }
  const phases: number[] = [
    ...Array.from(
      { length: 8 },
      (_: unknown, index: number): number => (Math.PI * index) / 4,
    ),
    heelResult.result.phase,
    medial.phase,
    lateral.phase,
    ...extrema.map((item: IAutoMovieHumanFootPath.IMinimum): number => item.phase),
  ]
    .map(
      (phase: number): number =>
        ((phase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
    )
    .sort((a: number, b: number): number => a - b)
    .filter(
      (phase: number, index: number, all: number[]): boolean =>
        index === 0 || phase - all[index - 1]! > 1e-12,
    );
  function indexOf(phase: number): number {
    const normalized: number =
      ((phase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const found: number = phases.findIndex(
      (item: number): boolean => Math.abs(item - normalized) <= 1e-12,
    );
    if (found < 0)
      throw new Error("Foot landmark phase is absent from its emitted path");
    return found;
  }
  const paths: IAutoMovieHumanFootSurface.IPath[] = [];
  for (const address of all) {
    const path: ReturnType<typeof humanFootPath> = humanFootPath(address, phases, scale);
    if (path.warnings !== undefined) warnings.push(...path.warnings);
    if (!path.success) return { ...path, warnings };
    paths.push(path.value);
  }
  const hindPaths: IAutoMovieHumanFootSurface.IPath[] = paths.slice(0, hind.length);
  const frontPaths: IAutoMovieHumanFootSurface.IPath[] = paths.slice(hind.length - 1);
  const landmarks: Record<
    IAutoMovieHumanFootSurface.Landmark,
    IAutoMovieHumanFootSurface.ILandmark
  > = {
    plantarHeel: {
      module: "hindfoot",
      path: heelResult.path,
      point: indexOf(heelResult.result.phase),
    },
    medialBall: {
      module: "forefoot",
      path: medialPath,
      point: indexOf(medial.phase),
    },
    lateralBall: {
      module: "forefoot",
      path: lateralPath,
      point: indexOf(lateral.phase),
    },
  };
  const rear: ReturnType<typeof unit> = unit(
    AutoMovieEngineSolidVector.sub(hindPaths.at(-1)!.centre, hindPaths[0]!.centre),
  );
  if (!rear.success) return rear;
  const toe: ReturnType<typeof unit> = unit(
    AutoMovieEngineSolidVector.sub(frontPaths.at(-1)!.centre, frontPaths[0]!.centre),
  );
  if (!toe.success) return toe;
  const modules: Record<
    "hindfoot" | "forefoot",
    IAutoMovieHumanFootSurface.IModule
  > = {
    hindfoot: {
      bone: `${own}Subtalar`,
      axis: rear.value,
      paths: hindPaths,
    },
    forefoot: {
      bone: `${own}Midfoot`,
      axis: toe.value,
      paths: frontPaths,
    },
  };
  const heights: Record<IAutoMovieHumanFootSurface.Landmark, number> = {
    plantarHeel: 0,
    medialBall: 0,
    lateralBall: 0,
  };
  for (const name of ["plantarHeel", "medialBall", "lateralBall"] as const) {
    const address: IAutoMovieHumanFootSurface.ILandmark = landmarks[name];
    heights[name] =
      modules[address.module].paths[address.path]!.points[address.point]![1];
  }
  const value: IAutoMovieHumanFootSurface.ISide = {
    ...modules,
    landmarks,
    support: {
      minimumHeight: Math.min(
        ...paths.flatMap(
          (item: IAutoMovieHumanFootSurface.IPath): number[] =>
            item.points.map((point: AutoMovieVector3Tuple): number => point[1]),
        ),
      ),
      landmarkHeights: heights,
    },
  };
  return { success: true, value, warnings };
}
