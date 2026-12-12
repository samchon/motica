import type {
  IAutoMovieInspectionLegendEntry,
  IAutoMovieMark,
  IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderInspectionDiagnosticOverlay } from "../../scene/IAutoMovieRenderInspectionDiagnosticOverlay";
import type { IAutoMovieRenderInspectionDiagnosticsProps } from "../../scene/IAutoMovieRenderInspectionDiagnosticsProps";
import type { IAutoMovieRenderInspectionOverlay } from "../../scene/IAutoMovieRenderInspectionOverlay";
import { isMesh } from "../three-kinds/isMesh";
import type { ICreateInspectionDiagnosticOverlayWitness } from "./ICreateInspectionDiagnosticOverlayWitness";
import type { IKeptInspectionMark } from "./IKeptInspectionMark";
import type { IKeptInspectionOverlay } from "./IKeptInspectionOverlay";
import { buildInspectionMarks } from "./buildInspectionMarks";
import { createInspectionCubeFills } from "./createInspectionCubeFills";
import { cube } from "./cube";
import { legendOf } from "./legendOf";
import { placeInspectionCube } from "./placeInspectionCube";
import { select } from "./select";

/**
 * Create a witness-cube overlay that review pictures share.
 *
 * Each picture draws a red outline at each confirmed error and amber at each
 * warning or possible error, in world space through the stroke renderer.
 * Confirmed route and motion errors also get a translucent red box fill.
 * A shared validation result supplies its world points directly.
 * A standalone take can retain its route and motion error locations across
 * its clock. The overlay reuses matching batches, updating their vertices and
 * fill instance positions. The overlay is attached to the scene only for the
 * caller's render, including when it throws.
 *
 * @returns The overlay; dispose it when the pictures end.
 */
export function createInspectionDiagnosticOverlay(): IAutoMovieRenderInspectionDiagnosticOverlay {
  let kept: IKeptInspectionOverlay | undefined;
  const translation: THREE.Matrix4 = new THREE.Matrix4();
  function dispose(): void {
    if (kept === undefined) return;
    kept.fills?.geometry.dispose();
    kept.fills?.material.dispose();
    kept.fills?.dispose();
    kept.overlay.dispose();
    kept = undefined;
  }
  return {
    render: (
      props: IAutoMovieRenderInspectionDiagnosticsProps,
    ): IAutoMovieInspectionLegendEntry[] => {
      if (
        (props.diagnostics?.findings.length ?? 0) === 0 &&
        props.validation === undefined
      ) {
        props.render();
        return [];
      }
      const witnesses: ICreateInspectionDiagnosticOverlayWitness[] = select(
        props.diagnostics,
        props.validation,
        props.filmTime,
        props.holdMotionWitnesses,
      );
      if (witnesses.length === 0) {
        props.render();
        return [];
      }
      const fillCount: number = witnesses.reduce(
        (count: number, witness: ICreateInspectionDiagnosticOverlayWitness): number =>
          count + Number(witness.fill === true),
        0,
      );
      let active: IKeptInspectionOverlay | undefined =
        kept !== undefined &&
        kept.stroke === props.stroke &&
        kept.marks.length === witnesses.length &&
        (kept.fills?.count ?? 0) === fillCount
          ? kept
          : undefined;
      if (active !== undefined) {
        const keptMarks: IKeptInspectionMark[] = active.marks;
        for (let i: number = 0; i < witnesses.length; ++i)
          if (keptMarks[i]!.color !== witnesses[i]!.color) {
            active = undefined;
            break;
          }
      }
      if (active === undefined) {
        dispose();
        const marks: IKeptInspectionMark[] = witnesses.map(
          (
            witness: { point: IAutoMovieVector3; color: number },
            index: number,
          ): { mark: IAutoMovieMark; color: number } => ({
            mark: cube(witness.point, index, witness.color),
            color: witness.color,
          }),
        );
        const overlay: IAutoMovieRenderInspectionOverlay = buildInspectionMarks(
          [{ anchor: null, marks }],
          {
            stroke: props.stroke,
            xray: true,
          },
        );
        for (const child of overlay.object.children)
          if (isMesh(child)) {
            if (Array.isArray(child.material)) {
              for (const material of child.material) material.opacity = 0.78;
            } else child.material.opacity = 0.78;
          }
        const fills: IKeptInspectionOverlay["fills"] =
          fillCount === 0 ? null : createInspectionCubeFills(fillCount);
        if (fills !== null) overlay.object.add(fills);
        active = {
          overlay,
          marks,
          fills,
          stroke: props.stroke,
          width: 0,
          height: 0,
        };
        kept = active;
      } else {
        const keptMarks: IKeptInspectionMark[] = active.marks;
        for (let i: number = 0; i < witnesses.length; ++i)
          placeInspectionCube(keptMarks[i]!.mark, witnesses[i]!.point);
      }
      if (active.fills !== null) {
        let index: number = 0;
        for (const { fill, point } of witnesses)
          if (fill === true)
            active.fills.setMatrixAt(
              index++,
              translation.makeTranslation(point.x, point.y, point.z),
            );
        active.fills.instanceMatrix.needsUpdate = true;
        active.fills.boundingBox = null;
        active.fills.boundingSphere = null;
      }
      if (active.width !== props.width || active.height !== props.height) {
        active.overlay.resize(props.width, props.height);
        active.width = props.width;
        active.height = props.height;
      }
      const object: THREE.Object3D = active.overlay.object;
      props.scene.add(object);
      try {
        object.updateWorldMatrix(true, false);
        active.overlay.update();
        props.render();
      } finally {
        props.scene.remove(object);
      }
      return legendOf(witnesses);
    },
    dispose,
  };
}
