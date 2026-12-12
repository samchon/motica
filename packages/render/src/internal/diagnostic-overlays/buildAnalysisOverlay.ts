import type {
  IAutoMovieAnalysisMetric,
  IAutoMovieAnalysisRun,
  IAutoMovieAnalysisSample,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderAnalysisOverlayObject } from "../../scene/IAutoMovieRenderAnalysisOverlayObject";
import { analysisRampColor } from "../render-modes/analysisRampColor";
import type { IBuildAnalysisOverlayObjectColor } from "./IBuildAnalysisOverlayObjectColor";
import type { IBuildAnalysisOverlayObjectProps } from "./IBuildAnalysisOverlayObjectProps";
import type { IBuildAnalysisOverlayObjectPropsDomain } from "./IBuildAnalysisOverlayObjectPropsDomain";

/**
 * Draw one solved analysis metric as a field of coloured points.
 *
 * The points are the run's recorded samples of the metric; no measurement is
 * recomputed, so a run without a drawable field is refused rather than drawn.
 * The ramp spans the drawn samples unless the caller pins a domain, so two
 * instants of one study can share one scale. A field whose values are all
 * equal is drawn at the middle of the ramp.
 *
 * @param props The run, the metric key, and the optional point size, ramp
 *   domain and borrowed material.
 * @returns The point field, its sample count and range, and a release that
 *   keeps a borrowed material.
 * @throws For a run that is not a success, with its reason; a metric the run
 *   does not carry; a metric without a value, with its gap reason; a metric
 *   without spatial samples; a point size at or below zero; and a domain whose
 *   maximum is below its minimum.
 */
export function buildAnalysisOverlay(
  props: IBuildAnalysisOverlayObjectProps,
): IAutoMovieRenderAnalysisOverlayObject {
  const run: IAutoMovieAnalysisRun = props.run;
  if (!run.outcome.success)
    throw new Error(
      `analysis run "${run.id}" is "${run.outcome.type}", so it has no field to draw: ${run.outcome.reason}`,
    );
  const metric: IAutoMovieAnalysisMetric | undefined = run.outcome.metrics.find(
    (entry: IAutoMovieAnalysisMetric): boolean => entry.key === props.metric,
  );
  if (metric === undefined)
    throw new Error(
      `analysis run "${run.id}" carries no metric "${props.metric}" to draw`,
    );
  if (metric.value === null)
    throw new Error(
      `analysis run "${run.id}" produced no value for "${props.metric}", so it has no field to draw: ${metric.gap!.reason}`,
    );
  const samples: IAutoMovieAnalysisSample[] = run.outcome.samples.filter(
    (sample: IAutoMovieAnalysisSample): boolean => sample.key === props.metric,
  );
  if (samples.length === 0)
    throw new Error(
      `analysis run "${run.id}" measured "${props.metric}" but recorded no spatial samples of it, so there is no field to draw`,
    );
  const size: number = props.size ?? 0.1;
  if (size <= 0)
    throw new Error(
      `an analysis overlay point size must be above zero, but was ${size}`,
    );

  const values: number[] = samples.map(
    (sample: IAutoMovieAnalysisSample): number => sample.value,
  );
  const min: number = props.domain?.min ?? Math.min(...values);
  const max: number = props.domain?.max ?? Math.max(...values);
  if (max < min)
    throw new Error(
      `an analysis overlay ramp domain must be a range with max at or above min, but was [${min}, ${max}]`,
    );
  const span: number = max - min;

  const positions: Float32Array<ArrayBuffer> = new Float32Array(
    samples.length * 3,
  );
  const colors: Float32Array<ArrayBuffer> = new Float32Array(
    samples.length * 3,
  );
  samples.forEach((sample: IAutoMovieAnalysisSample, index: number): void => {
    positions[index * 3] = sample.position.x;
    positions[index * 3 + 1] = sample.position.y;
    positions[index * 3 + 2] = sample.position.z;
    // A flat field has no spread to normalize, so it is drawn at the middle of
    // the ramp: the alternative is a division by zero that paints every sample
    // the same accidental colour.
    const color: IBuildAnalysisOverlayObjectColor = analysisRampColor(
      span === 0 ? 0.5 : (sample.value - min) / span,
    );
    colors[index * 3] = color.r;
    colors[index * 3 + 1] = color.g;
    colors[index * 3 + 2] = color.b;
  });

  const geometry: THREE.BufferGeometry<
    THREE.NormalBufferAttributes,
    THREE.BufferGeometryEventMap
  > = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const owned: boolean = props.material === undefined;
  const material: THREE.PointsMaterial =
    props.material ??
    new THREE.PointsMaterial({
      size,
      vertexColors: true,
      sizeAttenuation: true,
    });
  const object: THREE.Points<
    THREE.BufferGeometry<
      THREE.NormalBufferAttributes,
      THREE.BufferGeometryEventMap
    >,
    THREE.PointsMaterial,
    THREE.Object3DEventMap
  > = new THREE.Points(geometry, material);
  object.name = `analysis:${run.id}:${props.metric}`;
  object.userData.autoMovieAnalysis = {
    run: run.id,
    domain: run.domain,
    metric: metric.key,
    unit: metric.unit,
    status: metric.status,
    min,
    max,
    digest: run.digest,
  };
  return {
    object,
    dispose: (): void => {
      geometry.dispose();
      if (owned) material.dispose();
    },
    count: (): number => samples.length,
    range: (): IBuildAnalysisOverlayObjectPropsDomain => ({ min, max }),
  };
}
