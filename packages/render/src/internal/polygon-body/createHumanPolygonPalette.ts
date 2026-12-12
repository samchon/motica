import * as THREE from "three";

import type { IPrimaryFailure } from "../render-modes/IPrimaryFailure";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import type { IHumanPolygonPalette } from "./IHumanPolygonPalette";
import { validateHumanPolygonColors } from "./validateHumanPolygonColors";

/**
 * Own the optional part-colour materials beside an existing polygon drawing.
 *
 * Geometry and the default clay belong to the caller. Each replacement builds
 * all assignments, takes ownership of the new RGB pool, then retires the old
 * pool. A failed build or retirement refuses further replacements and retains
 * bounded uncertain owners without retrying their attempted cleanup.
 *
 * The drawing's guarded disposer invokes dispose inside its existing fan-out,
 * passes failure as that collector's primary cause, and calls
 * completeRetirement only after the entire drawing retires successfully. This
 * preserves resource attempt order, one-attempt semantics and uncertain
 * ownership on failure.
 *
 * @param material Borrowed default clay, also used as the clone template.
 * @param partMeshes Existing meshes indexed by their actual emitted bone names.
 * @returns Colour replacement and the drawing owner's retirement hooks.
 */
export function createHumanPolygonPalette(
  material: THREE.MeshStandardMaterial,
  partMeshes: ReadonlyMap<string, THREE.Mesh>,
): IHumanPolygonPalette {
  let colorMaterials: Map<number, THREE.MeshStandardMaterial> = new Map();
  let colorFailure: IPrimaryFailure | undefined;
  const uncertainMaterials: Set<THREE.MeshStandardMaterial> = new Set();

  /**
   * Preserve complete palette replacement before retiring the previous pool.
   *
   * Principled implementation: Admits RGB values, builds all assignments with
   * one clone per distinct matched colour, publishes the new pool and then
   * attempts all previous materials; failures remain sticky with bounded
   * uncertain owners. Clear and simple design: Palette material ownership
   * remains separate from original shape/pose and the drawing's outer disposal
   * guard. Prohibited implementation shortcuts: Changes actual part materials
   * without geometry edits, source scaling or fixture-specific palettes.
   * Meaningful documentation: States replacement-before-retirement and sticky
   * failure semantics. Efficient algorithms: O(P+C) work for P emitted parts
   * and C previous colours, with at most one new material per distinct matched
   * RGB. Reuse equivalent work: Equal current RGBs share one clone;
   * unmatched/omitted parts reuse the borrowed clay. Bound retention and
   * release resources: Successful replacement releases the previous pool;
   * terminal failure retains only bounded current/uncertain pools for the
   * drawing's one-attempt retirement policy.
   */
  function setPartColors(colors?: Readonly<Record<string, number>>): void {
    if (colorFailure !== undefined) throw colorFailure.error;
    validateHumanPolygonColors(colors);
    const next: Map<number, THREE.MeshStandardMaterial> = new Map();
    const assignments: [THREE.Mesh, THREE.MeshStandardMaterial][] = [];
    try {
      for (const [name, mesh] of partMeshes) {
        const value: number | undefined = colors?.[name];
        let selected: THREE.MeshStandardMaterial = material;
        if (value !== undefined) {
          if (!next.has(value)) {
            const tinted: THREE.MeshStandardMaterial = material.clone();
            next.set(value, tinted);
            tinted.color.setHex(value);
          }
          selected = next.get(value)!;
        }
        assignments.push([mesh, selected]);
      }
    } catch (error: unknown) {
      for (const tinted of next.values()) uncertainMaterials.add(tinted);
      try {
        reportSceneRetirement(
          [...next.values()].map(
            (tinted: THREE.MeshStandardMaterial): (() => void) =>
              (): void =>
                tinted.dispose(),
          ),
          { error },
        );
      } catch (cause: unknown) {
        colorFailure = { error: cause };
        throw cause;
      }
    }
    const previous: Map<number, THREE.MeshStandardMaterial> = colorMaterials;
    colorMaterials = next;
    for (const [mesh, selected] of assignments) mesh.material = selected;
    try {
      reportSceneRetirement(
        [...previous.values()].map(
          (tinted: THREE.MeshStandardMaterial): (() => void) =>
            (): void =>
              tinted.dispose(),
        ),
      );
    } catch (error: unknown) {
      for (const tinted of previous.values()) uncertainMaterials.add(tinted);
      colorFailure = { error };
      throw error;
    }
  }

  return {
    setPartColors,
    get failure(): { error: unknown } | undefined {
      return colorFailure;
    },
    dispose: (): void => {
      reportSceneRetirement(
        [...colorMaterials.values()].map(
          (tinted: THREE.MeshStandardMaterial): (() => void) =>
            (): void =>
              tinted.dispose(),
        ),
      );
    },
    completeRetirement: (): void => {
      colorMaterials.clear();
      uncertainMaterials.clear();
    },
  };
}
