import type * as THREE from "three";

import { createInspectionDiagnosticOverlay } from "../internal/diagnostic-overlays/createInspectionDiagnosticOverlay";
import { createInspectionDots } from "../internal/diagnostic-overlays/createInspectionDots";
import type { IAutoMovieRenderInspectionDiagnosticOverlay } from "./IAutoMovieRenderInspectionDiagnosticOverlay";

/** Public operations for Auto Movie Render Inspection Overlay. */
export namespace AutoMovieRenderInspectionOverlay {
  /** Named input contract for creating inspection point marks. */
  /** Point stroke width and depth behavior. */
  export interface ICreateDotsOptions {
    /** Inspection stroke width in screen pixels. */
    stroke: number;
    /** Whether the points ignore depth. */
    xray: boolean;
  }
  /** Point buffers and their draw options. */
  export interface ICreateDotsProps {
    /** XYZ position buffer, one point per triple. */
    positions: Float32Array;
    /** Matching linear RGB colour buffer. */
    colors: Float32Array;
    /** Point stroke width and depth behavior. */
    options: ICreateDotsOptions;
  }
  /**
   * Create one screen-sized, unlit point per xyz vertex with its matching
   * colour. Position and colour buffers remain shared with the returned object
   * so the caller can update positions in place. Points are three stroke widths
   * across. Xray disables depth testing; otherwise the shader leads points
   * toward camera.
   *
   * @throws {Error} When buffer lengths differ or are not xyz triples.
   */
  export function createDots(props: ICreateDotsProps): THREE.Points {
    return createInspectionDots(props);
  }
  /**
   * Create a witness-cube overlay that review pictures share.
   *
   * Each picture draws confirmed errors in red and warnings or possible
   * errors in amber, at measured world points. Placed inspection packets and
   * SDK results share the same stroke renderer. Confirmed route and motion
   * errors also have translucent red fills. For a standalone take, the host
   * may retain its route and motion error locations while the take plays.
   * The overlay reuses batches with the same sizes, colours and stroke. It is
   * attached to the scene only for the caller's render, including when it throws.
   *
   * @returns The overlay; dispose it when the pictures end.
   */
  export function createDiagnosticOverlay(): IAutoMovieRenderInspectionDiagnosticOverlay {
    return createInspectionDiagnosticOverlay();
  }

  /** Inspection stroke width and depth behavior. */
  export interface IStrokeOptions {
    /** Inspection stroke width in screen pixels. */
    stroke: number;
    /** Whether the strokes ignore depth. */
    xray: boolean;
  }
}
