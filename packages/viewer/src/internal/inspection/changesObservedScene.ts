import type { IAutoMovieCapturePlanRequest } from "@automovie/interface";

/**
 * Whether applying an inspection changes what a placed observation reads.
 *
 * `applyInspection` takes unselected objects off their layers
 * (`parts`, `hide`, `surface` off), overrides materials (`shade` other than
 * beauty, `color`), adds mark geometry to its overlay group (`marks`, `trail`),
 * lays a reference plane in it (`underlay`) and gives materials a clipping
 * plane (`section`). An inspection with none of these leaves only its empty
 * overlay group and its screen-space labels, which no observer reads, so the
 * scene it leaves can be observed and picked as placed. A grid draws only
 * through `marks`, and a picked point changes nothing.
 *
 * @param inspection The inspection of a request.
 * @returns True when the scene must be restored before an observation.
 */
export function changesObservedScene(
  inspection: IAutoMovieCapturePlanRequest["inspection"],
): boolean {
  return (
    inspection.parts.length !== 0 ||
    inspection.hide.length !== 0 ||
    !inspection.surface ||
    inspection.shade !== "beauty" ||
    inspection.color.length !== 0 ||
    inspection.marks.length !== 0 ||
    inspection.trail.length !== 0 ||
    inspection.underlay !== null ||
    inspection.section !== null
  );
}
