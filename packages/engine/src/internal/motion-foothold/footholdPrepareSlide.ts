import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionFoothold } from "../../motion/AutoMovieEngineMotionFoothold";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";
import { preparePhysicalPropSlide } from "../physical-prop/preparePhysicalPropSlide";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Slides a foot that does not hold, until it is lifted.
 */
export function footholdPrepareSlide(
  props: AutoMovieEngineMotionFoothold.ISlide,
):
  | IAutoMovieResult.ISuccess<(t: number) => IAutoMovieVector3, never>
  | IKernelRefusal<
      AutoMovieEnginePhysicalProp.RefusalKind | "duration"
    > {
  const { foothold, duration, friction, velocity }: AutoMovieEngineMotionFoothold.ISlide = props;
  if (duration <= 0)
    return refuseKernel(
      "duration",
      "duration",
      duration,
      "give a positive slip duration",
    );
  const position: IAutoMovieVector3 = { ...foothold.position };
  if (!foothold.slips)
    return {
      success: true,
      value: (): IAutoMovieVector3 => ({ ...position }),
    };
  const slide: ReturnType<typeof preparePhysicalPropSlide> =
    preparePhysicalPropSlide({
      from: { position, rotation: { ...foothold.rotation } },
      surface: {
        point: position,
        normal: { ...foothold.normal },
        friction,
        resistance: 0,
      },
      velocity: { ...velocity },
      start: 0,
      end: duration,
    });
  if (!slide.success) return slide;
  const at: AutoMovieEnginePhysicalProp.ISlidePlan["at"] = slide.value.at;
  const end: IAutoMovieVector3 = at(duration).transform.position;
  return {
    success: true,
    value: (t: number): IAutoMovieVector3 =>
      t <= 0
        ? { ...position }
        : t >= duration
          ? { ...end }
          : at(t).transform.position,
  };
}
