import type {
  IAutoMovieMotionGround,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieWorldGroundSample,
} from "@automovie/interface";

import { heading as spatialFrameHeading } from "../motion-frame/spatial-frame/heading";
import { preparePoint as spatialFramePreparePoint } from "../motion-frame/spatial-frame/preparePoint";
import { findStrideFoothold } from "../motion-stance/findStrideFoothold";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import type { IFrame } from "./IFrame";
import type { IIndexed } from "./IIndexed";
import type { IRanged } from "./IRanged";
import type { IStanceResult } from "./IStanceResult";
import { prepareRanged } from "./prepareRanged";

/**
 * A window's stance: its plant under the carrier's point `mount` at the
 * window's middle second, or, for a stance that never ends, at the middle of
 * its part inside the planned window.
 */
export function prepareStance(
  props: IFrame,
  ground: IAutoMovieMotionGround,
  spacing: number,
): (window: IIndexed) => IStanceResult {
  const plannedEnd: number = props.end;
  const readCarrier: IFrame["carrier"] = props.carrier;
  const search: IFrame["foothold"] = props.foothold;
  const ranged: ReturnType<typeof prepareRanged> | undefined =
    props.range === undefined ? undefined : prepareRanged(props, props.range);
  return (window: IIndexed): IStanceResult => {
    const { index, start, end }: IIndexed = window;
    const finish: number = end === Infinity ? Math.max(start, plannedEnd) : end;
    const middle: number = (start + finish) / 2;
    const carrier: IAutoMovieTransform = readCarrier(middle);
    const place: (point: IAutoMovieVector3) => IAutoMovieVector3 =
      spatialFramePreparePoint(carrier);
    const range: IRanged | undefined = ranged?.(
      start,
      finish,
      middle,
      carrier,
      place,
    );
    const point: IAutoMovieVector3 = place(range?.mount ?? props.mount);
    if (search !== undefined) {
      const heading: number = spatialFrameHeading(carrier.rotation) / DEG2RAD;
      const fitted: ReturnType<typeof findStrideFoothold> = findStrideFoothold(
        search,
        spacing,
        ground,
        point,
        heading,
        range?.contains,
      );
      return fitted.success
        ? {
            ...fitted,
            value: { index, start, end, heading, ...fitted.value },
          }
        : {
            ...fitted,
            errors: fitted.errors.map((error) => ({
              ...error,
              reason: `stance ${index} at ${start} s: ${error.reason}`,
              location: {
                ...error.location,
                filmTime: error.location?.filmTime ?? middle,
                point: error.location?.point ?? point,
              },
            })),
          };
    }
    const support: IAutoMovieWorldGroundSample | undefined = ground.sample?.(
      point.x,
      point.z,
    );
    return {
      success: true,
      value: {
        index,
        start,
        end,
        position: {
          x: point.x,
          y: support?.height ?? ground.height(point.x, point.z),
          z: point.z,
        },
        ...(support === undefined
          ? {}
          : { normal: support.normal === null ? null : { ...support.normal } }),
        heading: spatialFrameHeading(carrier.rotation) / DEG2RAD,
      },
    };
  };
}
