import type { IAutoMovieHumanSkeleton } from "@automovie/interface";
import type { Mesh } from "three";

import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import { JOINTED } from "../collision-inspection/JOINTED";
import type { ICartoonFaceInputSnapshot } from "./ICartoonFaceInputSnapshot";
import type { IBuildHumanCartoonFaceResult } from "./IBuildHumanCartoonFaceResult";
import { buildHumanCartoonFace } from "./buildHumanCartoonFace";
import { buildHumanPolygon } from "./buildHumanPolygon";
import { cloneCartoonFaceInput } from "./cloneCartoonFaceInput";
import { declareHumanPolygonFace } from "./declareHumanPolygonFace";
import { sameCartoonFaceInput } from "./sameCartoonFaceInput";

/**
 * A posed polygon figure with its cartoon face: the original polygon drawing
 * ({@link AutoMovieRenderHumanPolygon.build}) built once from the evaluator's neutral output,
 * and a face ({@link AutoMovieRenderHumanCartoon.buildFace}) on its actual head front.
 *
 * `place` applies an evaluated pose to the existing groups. A gaze change
 * updates the pupils in place. A jaw or expression change rebuilds the face
 * and releases the previous geometry. The evaluator is a
 * structural function (a Human skeleton evaluator fits); the Viewer imports no
 * figure generator.
 *
 * A supplied profile declares the same body joins as {@link build}. Each
 * face excludes its fitted marks from the head and one another and preserves
 * the figure's other authored joins for the placed-scene collision check.
 *
 * @returns The figure's root object, its drawing, the pose port and disposal.
 */
export function createRenderPolygonFigure(input: AutoMovieRenderHumanPolygon.ICreateFigureProps): AutoMovieRenderHumanPolygon.IFigure {
  const { evaluate, partColors, profile } = input;
  const drawing: AutoMovieRenderHumanPolygon.IDrawing = buildHumanPolygon(
    evaluate({}),
    {
      ...(partColors === undefined ? {} : { partColors }),
      ...(profile === undefined ? {} : { profile }),
    },
  );
  const headMesh: Mesh = drawing.parts.get("head")!;
  let face: IBuildHumanCartoonFaceResult | null = null;
  let snapshot: ICartoonFaceInputSnapshot | null = null;
  let registered: unknown;
  let disposed: boolean = false;
  const figure: AutoMovieRenderHumanPolygon.IFigure = {
    object: drawing.object,
    drawing,
    unsupported: [],
    place: (
      output: Pick<IAutoMovieHumanSkeleton.IOutput, "posed" | "compression">,
      head?: AutoMovieRenderHumanCartoon.IHeadPose,
      expression?: AutoMovieRenderHumanCartoon.IExpression,
    ): void => {
      if (disposed) throw new Error("The polygon figure is disposed");
      drawing.setPose(output);
      if (face !== null && snapshot !== null && sameCartoonFaceInput(snapshot, head, expression)) {
        if (registered !== drawing.object.userData[JOINTED]) {
          declareHumanPolygonFace(drawing.object, headMesh, face.object, face.object);
          registered = drawing.object.userData[JOINTED];
        }
        if (head?.eyes?.left?.horizontal === snapshot.leftH &&
            head?.eyes?.left?.vertical === snapshot.leftV &&
            head?.eyes?.right?.horizontal === snapshot.rightH &&
            head?.eyes?.right?.vertical === snapshot.rightV) return;
        face.look(head?.eyes);
        snapshot = {
          ...snapshot,
          neutral: head === undefined && expression === undefined,
          leftH: head?.eyes?.left?.horizontal,
          leftV: head?.eyes?.left?.vertical,
          rightH: head?.eyes?.right?.horizontal,
          rightV: head?.eyes?.right?.vertical,
        };
        return;
      }
      const built: IBuildHumanCartoonFaceResult =
        buildHumanCartoonFace(drawing.head, expression, head);
      declareHumanPolygonFace(
        drawing.object,
        headMesh,
        built.object,
        face?.object,
      );
      registered = drawing.object.userData[JOINTED];
      if (face !== null) {
        drawing.head.object.remove(face.object);
        face.dispose();
      }
      face = built;
      snapshot = cloneCartoonFaceInput(head, expression);
      drawing.head.object.add(built.object);
      figure.unsupported = built.unsupported;
    },
    dispose: (): void => {
      if (disposed) return;
      disposed = true;
      snapshot = null;
      if (face !== null) {
        drawing.head.object.remove(face.object);
        face.dispose();
        face = null;
      }
      drawing.dispose();
    },
  };
  return figure;
}
