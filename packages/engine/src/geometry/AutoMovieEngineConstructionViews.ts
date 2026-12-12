import type {
  IAutoMovieResult,
  IAutoMovieConstructionAxis,
  IAutoMovieConstructionParameter,
  IAutoMovieConstructionSource,
  IAutoMovieConstructionView,
  IAutoMovieSolidIntersection,
  IAutoMovieVector3,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { CONSTRUCTION_VIEWS_SCALE } from "../internal/solid-construction/CONSTRUCTION_VIEWS_SCALE";
import { frameConstructionViews } from "../internal/solid-construction/frameConstructionViews";
import { parameterConstructionViews } from "../internal/solid-construction/parameterConstructionViews";
import { partConstructionViews } from "../internal/solid-construction/partConstructionViews";
import { pointConstructionViews } from "../internal/solid-construction/pointConstructionViews";
import { vectorConstructionViews } from "../internal/solid-construction/vectorConstructionViews";

/**
 * A construction tree's view part as the view-to-section operator's input
 * (`IAutoMovieViewPart`): declared metres become kernel millimetres once, while
 * an explicit source leaf reads its already evaluated input from this call's
 * context.
 *
 * Lengths (stations, chart coordinates, girths, axis points, steps) are scaled
 * by {@link SCALE}; shares, departures and directions are not.
 */
export namespace AutoMovieEngineConstructionViews {
  /** Millimetres per metre: the kernel's unit over the tree's. */
  export const SCALE: number = CONSTRUCTION_VIEWS_SCALE;

  /**
   * The operator's part for a view.
   *
   * @param view A declarative metre view or an explicit evaluated-source leaf.
   * @param sources This invocation's immutable source map, containing
   *   millimetre inputs and their actual function owners.
   * @returns The part in millimetres, or the axis/source admission rule it
   *   broke. Outline/order/section admission belongs to ViewLoft, not this
   *   copy.
   */
  export function part(
    view: IAutoMovieConstructionView | IAutoMovieConstructionSource,
    sources?: ReadonlyMap<string, IAutoMovieViewPart>,
  ): IAutoMovieResult<IAutoMovieViewPart, IAutoMovieGeometryError, null> {
    return partConstructionViews(view, sources);
  }

  /**
   * The frame function an axis record names.
   *
   * @param axis The axis, metres.
   * @returns The axis in millimetres, or the admission rule it broke. An
   *   explicitly requested jointed material roll preserves the base
   *   origin/normal plane and scales its two physical stations once while
   *   retaining the caller's signed direction.
   */
  export function frame(
    axis: IAutoMovieConstructionAxis,
  ): IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> {
    return frameConstructionViews(axis);
  }

  /**
   * A join curve's parameter record as the trace's parameter, the angle's
   * centre in millimetres.
   *
   * @param p The parameter, metres.
   * @returns The kernel's parameter.
   */
  export function parameter(
    p: IAutoMovieConstructionParameter,
  ): IAutoMovieSolidIntersection.IParameter {
    return parameterConstructionViews(p);
  }

  /**
   * Copy a world point from construction-frame metres to kernel millimetres.
   *
   * @param p World coordinates, metres; finite representable scaled values are
   *   a consumer premise.
   * @returns A new three-component millimetre vector, with nonfinite products
   *   left observable.
   */
  export function point(p: IAutoMovieVector3): [number, number, number] {
    return pointConstructionViews(p);
  }

  /**
   * Copy a direction's components without a length-unit conversion.
   *
   * @param p Dimensionless direction in the construction's frame; this copy
   *   does not admit its length or angle.
   * @returns A new tuple with exactly the supplied components, without
   *   normalization.
   */
  export function vector(p: IAutoMovieVector3): [number, number, number] {
    return vectorConstructionViews(p);
  }
}
