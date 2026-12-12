import type { Object3D } from "three";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { readRenderInspectionEntityPath } from "../inspection-identity/readRenderInspectionEntityPath";
import { HUMANOID_JOINT_SOURCES } from "../render-modes/HUMANOID_JOINT_SOURCES";
import { isDisplayed } from "./isDisplayed";

/** Resolve the camera target list from its owning film and current placement. */
export function prepareFilmCameraTargets<Source>(
  production: IAutoMovieRenderFilmProduction<Source>,
): (
  sample: IAutoMovieRenderDrawScene.IPlacedSample,
) => readonly AutoMovieRenderInspectionCamera.IObservePlacedRequirement[] {
  const inspection: IAutoMovieRenderFilmProduction<Source>["inspectionCamera"] =
    production.inspectionCamera?.bind(production);
  if (inspection !== undefined)
    return (sample: IAutoMovieRenderDrawScene.IPlacedSample): readonly AutoMovieRenderInspectionCamera.IObservePlacedRequirement[] =>
      inspection(sample).targets;

  const source: unknown = production.humanPerformance?.();
  const values: unknown[] =
    source !== null && typeof source === "object" && "paths" in source &&
      source.paths !== null && typeof source.paths === "object"
      ? Object.values(source.paths)
      : [];
  const paths: string[] = values.filter((path: unknown): path is string => typeof path === "string");
  const authored: ReadonlySet<string> = new Set(paths);
  const terminalNames: ReadonlySet<string> = new Set(paths.flatMap((path: string): string[] => {
    const name: string = terminalName(path);
    return [name, name.replace(/#\d+$/u, "")];
  }));
  const needsUnnamed: boolean = paths.some((path: string): boolean => /\.children\[\d+\]$/u.test(path));

  // A name itself can contribute more than one path segment.
  function terminalName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
  }

  return ({ scene }: IAutoMovieRenderDrawScene.IPlacedSample): readonly AutoMovieRenderInspectionCamera.IObservePlacedRequirement[] => {
    const targets: AutoMovieRenderInspectionCamera.IObservePlacedRequirement[] = [];
    const frontiers: NonNullable<Parameters<typeof readRenderInspectionEntityPath>[0]["frontiers"]> = new Map();
    const found: Set<string> = new Set();
    const cast: Set<Object3D> = new Set();
    scene.traverse((object: Object3D): void => {
      if (authored.size !== 0) {
        if (!(object.name === "" ? needsUnnamed : terminalNames.has(terminalName(object.name)))) return;
        const path: string = readRenderInspectionEntityPath({ root: scene, object, frontiers });
        if (!authored.has(path)) return;
        found.add(path);
        if (isDisplayed(scene, object)) targets.push({ path, target: object });
      } else if (HUMANOID_JOINT_SOURCES.has(object) && isDisplayed(scene, object)) {
        // An actor wrapper carries the figure and its separate worn parts.
        const parent: Object3D | null = object.parent;
        cast.add(parent?.name.startsWith("actor.") === true ? parent : object);
      }
    });
    if (authored.size !== 0) {
      for (const path of authored)
        if (!found.has(path)) targets.push({ path, target: undefined });
    } else if (cast.size !== 0) {
      for (const target of cast)
        targets.push({ path: readRenderInspectionEntityPath({ root: scene, object: target, frontiers }), target });
    } else {
      for (const { id } of production.performance?.bodies ?? []) {
        const target: Object3D | undefined = scene.getObjectByName(id) ?? scene.getObjectByName(`actor.${id}`);
        if (target === undefined || isDisplayed(scene, target))
          targets.push({
            path: target === undefined ? id : readRenderInspectionEntityPath({ root: scene, object: target, frontiers }),
            target,
          });
      }
    }
    return targets;
  };
}
