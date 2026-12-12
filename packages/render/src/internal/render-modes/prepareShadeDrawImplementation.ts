import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import { createPoseCoco18Scratch } from "./createPoseCoco18Scratch";
import { createRelativeDepthScratch } from "./createRelativeDepthScratch";
import { disposePoseCoco18Scratch } from "./disposePoseCoco18Scratch";
import { disposeRelativeDepthScratch } from "./disposeRelativeDepthScratch";
import { drawPoseCoco18Pass } from "./drawPoseCoco18Pass";
import { drawRelativeDepthPass } from "./drawRelativeDepthPass";
import type { IPoseCoco18Scratch } from "./IPoseCoco18Scratch";
import type { IRelativeDepthScratch } from "./IRelativeDepthScratch";

/**
 * The shade-draw dispatcher the inspection hosts draw through: `relative`
 * depth through its float-target normalization pipeline, `coco18` pose
 * through its keypoint rasterizer, every other shade a plain render of the
 * shaded scene. A host that cannot drive render targets — no real WebGL
 * renderer — always takes the plain render.
 */
export function prepareShadeDrawImplementation(): AutoMovieRenderInspection.IPreparedShadeDraw {
  const depth: IRelativeDepthScratch = createRelativeDepthScratch();
  const pose: IPoseCoco18Scratch = createPoseCoco18Scratch();
  let disposed: boolean = false;
  return {
    draw(props: AutoMovieRenderInspection.IDrawShadeProps): void {
      if (disposed) throw new Error("The shade draw was disposed.");
      if (
        props.shade === "depth" &&
        props.depth === "relative" &&
        props.webgl
      )
        drawRelativeDepthPass(
          depth,
          props.renderer,
          props.scene,
          props.camera,
          props.width,
          props.height,
        );
      else if (
        props.shade === "pose" &&
        props.pose === "coco18" &&
        props.webgl
      )
        drawPoseCoco18Pass(
          pose,
          props.renderer,
          props.scene,
          props.camera,
          props.width,
          props.height,
        );
      else props.renderer.render(props.scene, props.camera);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      disposeRelativeDepthScratch(depth);
      disposePoseCoco18Scratch(pose);
    },
  };
}
