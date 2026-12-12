import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieEngineMotionChainCrack } from "../../motion/IAutoMovieEngineMotionChainCrack";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { ILoopSection } from "./ILoopSection";
import { loopSection } from "./loopSection";

/** Bind a finite section of the Goriely and McMillen travelling loop. */
export function prepareChainCrack(
  props: IAutoMovieEngineMotionChainCrack,
):
  | IAutoMovieResult.ISuccess<
      IAutoMovieEngineMotionChainCrack.IPrepared,
      never
    >
  | IKernelRefusal<IAutoMovieEngineMotionChainCrack.RefusalKind> {
  const { length, loopScale, taper, release }: IAutoMovieEngineMotionChainCrack =
    props;
  const { rootRadius, tipRadius }: IAutoMovieEngineMotionChainCrack.ITaper =
    taper;
  const {
    time: start,
    speed: initialSpeed,
  }: IAutoMovieEngineMotionChainCrack.IRelease = release;
  if (length <= 0)
    return refuseKernel(
      "length",
      "length",
      length,
      "Give a positive arc length.",
    );
  // The loop bound can overflow.
  if (loopScale <= 0 || length + 4 * loopScale === Infinity)
    return refuseKernel(
      "loop",
      "loopScale",
      loopScale,
      "Give a positive loop scale with finite position bounds.",
    );
  if (rootRadius <= 0)
    return refuseKernel(
      "taper",
      "taper.rootRadius",
      rootRadius,
      "Give a positive root radius.",
    );
  if (tipRadius <= 0 || tipRadius > rootRadius)
    return refuseKernel(
      "taper",
      "taper.tipRadius",
      tipRadius,
      "Give a positive tip radius no larger than the root radius.",
    );
  const radiusRatio: number = tipRadius / rootRadius;
  // The ratio can underflow.
  if (radiusRatio === 0)
    return refuseKernel(
      "taper",
      "taper.tipRadius",
      tipRadius,
      "Give a representable positive ratio of tip to root radius.",
    );
  const terminalSpeed: number = initialSpeed / radiusRatio;
  // The material velocity bound can overflow.
  if (initialSpeed <= 0 || 4 * terminalSpeed === Infinity)
    return refuseKernel(
      "release",
      "release.speed",
      initialSpeed,
      "Give a positive propagation speed with finite material velocity bounds.",
    );

  // PRL 88 244301, p. 3: the thin, slowly varying limit gives c proportional
  // to inverse radius and a fixed leading-order loop scale. Integrate 1/c
  // for a linear radius and invert the resulting quadratic without a solve.
  const meanRadiusRatio: number = (1 + radiusRatio) / 2;
  const duration: number = (length * meanRadiusRatio) / initialSpeed;
  const end: number = start + duration;
  // The arrival can overflow or round onto the release.
  if (end <= start || end === Infinity)
    return refuseKernel(
      "release",
      "release.time",
      start,
      "Give a finite release with a representable arrival after it.",
    );
  const radiusRatioSquared: number = radiusRatio * radiusRatio;
  const height: number = 2 * loopScale;

  function clamp(distance: number): number {
    return distance > 0 ? Math.min(distance, length) : 0;
  }

  return {
    success: true,
    value: {
      start,
      end,
      instants: [
        { label: "release", time: start },
        { label: "crack", time: end },
      ],
      at(time: number): IAutoMovieEngineMotionChainCrack.ISample {
        const phase: number =
          time > start ? Math.min(1, (time - start) / duration) : 0;
        const arrived: boolean = time >= end || phase === 1;
        const relativeRadius: number = arrived
          ? radiusRatio
          : Math.sqrt(1 - phase + phase * radiusRatioSquared);
        const arc: number = arrived
          ? length
          : length * ((2 * meanRadiusRatio * phase) / (1 + relativeRadius));
        const speed: number =
          start <= time && time <= end
            ? arrived
              ? terminalSpeed
              : initialSpeed / relativeRadius
            : 0;
        const root: ILoopSection = loopSection(-arc / loopScale);
        const factor: number = 2 * speed;
        const rootVerticalRate: number = root.sech * root.tanh;
        const rootAxialRate: number = root.sech * root.sech;

        return {
          arc,
          speed,
          position(distance: number): IAutoMovieVector3 {
            const station: number = clamp(distance);
            const sample: ILoopSection = loopSection((station - arc) / loopScale);
            return {
              x: 0,
              y: height * (sample.sech - root.sech),
              z: station - height * (sample.tanh - root.tanh),
            };
          },
          velocity(distance: number): IAutoMovieVector3 {
            if (factor === 0) return { x: 0, y: 0, z: 0 };
            const sample: ILoopSection = loopSection(
              (clamp(distance) - arc) / loopScale,
            );
            return {
              x: 0,
              y: factor * (sample.sech * sample.tanh - rootVerticalRate),
              z: factor * (sample.sech * sample.sech - rootAxialRate),
            };
          },
        };
      },
    },
  };
}
