import type {
  IAutoMovieResult,
  IAutoMovieMotionInterval,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionBound } from "../../geometry/AutoMovieEngineMotionBound";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import {
  MOTION_KEY_ONE,
  addMotionKeyFractions,
  compareMotionKeyFractions,
  divideMotionKeyFractions,
  multiplyMotionKeyFractions,
  roundMotionKeyFraction,
  scaleMotionKeyFraction,
  sqrtMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import { vectorOverflows } from "../motion-validation/vectorOverflows";
import { admitKernelResult } from "../validation-shared/admitKernelResult";
import type { AxisReader } from "./AxisReader";
import type { FractionVector } from "./FractionVector";
import type { Hit } from "./Hit";
import type { IAffineEntry } from "./IAffineEntry";
import type { IAxis } from "./IAxis";
import type { IPolynomialEntry } from "./IPolynomialEntry";
import type { IRoundShape } from "./IRoundShape";
import type { IRoundState } from "./IRoundState";
import type { Path } from "./Path";
import type { Result } from "./Result";
import type { Sample } from "./Sample";
import type { Scalar } from "./Scalar";
import { advanceContact } from "./advanceContact";
import { asVector } from "./asVector";
import { closestAxisPoints } from "./closestAxisPoints";
import { difference } from "./difference";
import { dot } from "./dot";
import { encloseContact } from "./encloseContact";
import { firstEndingAfter } from "./firstEndingAfter";
import { gap } from "./gap";
import { invalidContinuousContactTime } from "../continuous-contact/invalidContinuousContactTime";
import { pathRefusal } from "./pathRefusal";
import { prepareAffineEntry } from "./prepareAffineEntry";
import { prepareAxis } from "./prepareAxis";
import { prepareCenter } from "./prepareCenter";
import { preparePairTravel } from "./preparePairTravel";
import { preparePolynomialEntries } from "./preparePolynomialEntries";
import { scaleVector } from "./scaleVector";
import { support } from "./support";
import { unresolved } from "./unresolved";
import { vector } from "./vector";

/** Bind two admitted round shapes at common path and query stages. */
export function bindRoundShapes(
  first: IRoundShape,
  second: IRoundShape,
): AutoMovieEngineMotionBound.IImpactBinding {
  const radius: Scalar = addMotionKeyFractions(first.radius, second.radius);
  const radiusSquare: Scalar = multiplyMotionKeyFractions(radius, radius);
  const inwardRadius: Scalar = scaleMotionKeyFraction(second.radius, -1n);
  const spheres: boolean = first.tip === undefined && second.tip === undefined;

  return {
    preparePaths(
      a: Path,
      b: Path,
    ): IAutoMovieResult<
      AutoMovieEngineMotionBound.IImpact,
      IAutoMovieEngineKernelError<"coverage" | "path">,
      null
    > {
      const left = prepareCenter(a, first, "a");
      if (!left.success) return admitKernelResult(left);
      const right = prepareCenter(b, second, "b");
      if (!right.success) return admitKernelResult(right);
      const start: number = Math.max(
        left.value.interval.start,
        right.value.interval.start,
      );
      const end: number = Math.min(
        left.value.interval.end,
        right.value.interval.end,
      );
      const aPath = left.value;
      const bPath = right.value;
      if (
        spheres &&
        ((aPath.type === "rigid" && bPath.type === "polynomial-translation") ||
          (bPath.type === "rigid" && aPath.type === "polynomial-translation"))
      )
        return admitKernelResult(pathRefusal(
          aPath.type === "rigid" ? "a" : "b",
          0,
          "Pair a Hermite sphere path with a fixed-orientation translation.",
        ));
      const analytic: boolean =
        spheres && aPath.type !== "rigid" && bPath.type !== "rigid";
      const affine: IAffineEntry | undefined =
        analytic && aPath.type === "affine" && bPath.type === "affine"
          ? prepareAffineEntry(aPath, bPath, start, end, radiusSquare)
          : undefined;
      const polynomial: readonly IPolynomialEntry[] =
        analytic &&
        aPath.type !== "rigid" &&
        bPath.type !== "rigid" &&
        (aPath.type === "polynomial-translation" ||
          bPath.type === "polynomial-translation")
          ? preparePolynomialEntries(aPath, bPath, start, end, radiusSquare)
          : [];
      const travel: AutoMovieEngineMotionBound.IPrepared | undefined =
        start < end && !analytic
          ? preparePairTravel(aPath, bPath, start, end)
          : undefined;
      function prepareRead(): (t: number) => IRoundState | undefined {
        if (spheres)
          return (t: number): IRoundState | undefined => {
            const a: FractionVector | undefined = aPath.at(t);
            const b: FractionVector | undefined = bPath.at(t);
            return a === undefined || b === undefined ? undefined : state(a, b);
          };
        const axisA: AxisReader = prepareAxis(aPath);
        const axisB: AxisReader = prepareAxis(bPath);
        return (t: number): IRoundState | undefined => {
          const a: IAxis | undefined = axisA(t);
          const b: IAxis | undefined = axisB(t);
          if (a === undefined || b === undefined) return undefined;
          return state(...closestAxisPoints(a, b));
        };
      }
      const read: ReturnType<typeof prepareRead> = prepareRead();

      function state(a: FractionVector, b: FractionVector): IRoundState {
        const delta: FractionVector = difference(b, a);
        const square: Scalar = dot(delta, delta);
        return {
          a,
          b,
          delta,
          square,
          sign: compareMotionKeyFractions(square, radiusSquare),
        };
      }

      function sampleAt(t: number, state: IRoundState): Sample {
        const separation: readonly [number, number] = gap(
          state,
          radius,
          radiusSquare,
        );
        const sample: Sample = {
          time: t,
          lower: separation[0],
          upper: separation[1],
        };
        if (state.square.numerator === 0n) return sample;
        if (state.sign === 0) {
          // At tangency the exact center distance is the sum of the radii.
          // Project before rounding so both surfaces share one contact point.
          const direction: FractionVector = scaleVector(
            state.delta,
            divideMotionKeyFractions(MOTION_KEY_ONE, radius),
          );
          const point: IAutoMovieVector3 = support(
            state.a,
            direction,
            first.radius,
          );
          return !vectorOverflows(point)
            ? {
                ...sample,
                witness: {
                  pointA: point,
                  pointB: { ...point },
                  normal: asVector(direction.map((x) => roundMotionKeyFraction(x))),
                },
              }
            : sample;
        }
        const normal: IAutoMovieVector3 = asVector(
          state.delta.map(
            (component: Scalar): number =>
              (component.numerator < 0n ? -1 : 1) *
              sqrtMotionKeyFraction(
                divideMotionKeyFractions(
                  multiplyMotionKeyFractions(component, component),
                  state.square,
                ),
                0,
              ),
          ),
        );
        // Each component of the support direction is rounded from the exact
        // ratio. Each surface coordinate then incurs at most that direction
        // rounding scaled by the sphere radius and one final coordinate rounding.
        const direction: FractionVector = vector(normal);
        const pointA: IAutoMovieVector3 = support(
          state.a,
          direction,
          first.radius,
        );
        const pointB: IAutoMovieVector3 = support(
          state.b,
          direction,
          inwardRadius,
        );
        return !vectorOverflows(pointA) && !vectorOverflows(pointB)
          ? { ...sample, witness: { pointA, pointB, normal } }
          : sample;
      }

      function hit(
        t: number,
        state: IRoundState,
        contact: Hit["contact"],
        bracket: IAutoMovieMotionInterval,
      ): Result {
        return {
          success: true,
          value: {
            type: "hits",
            time: t,
            hits: [{ ...sampleAt(t, state), pair: 0, contact, bracket }],
          },
        };
      }

      return {
        success: true,
        value: {
          sample(t: number): Sample | undefined {
            if (!(start <= t && t <= end)) return undefined;
            const state: IRoundState | undefined = read(t);
            return state === undefined ? undefined : sampleAt(t, state);
          },
          terminal(
            t: number,
          ): Result {
            // Exact rational arithmetic reads only finite seconds.
            if (Math.abs(t) === Infinity) return invalidContinuousContactTime(t);
            const window: IAutoMovieMotionInterval = { start: t, end: t };
            if (t < start || t > end) return unresolved(window, "coverage");
            const state: IRoundState | undefined = read(t);
            if (state === undefined) return unresolved(window, "resolution");
            if (state.sign > 0) return { success: true, value: { type: "clear" } };
            return hit(
              t,
              state,
              state.sign === 0 ? "terminal-touch" : "terminal-overlap",
              window,
            );
          },
          first(
            window: IAutoMovieMotionInterval,
            maximumBracket?: number,
          ): Result {
            const { start: from, end: to }: IAutoMovieMotionInterval = window;
            if (Math.abs(from) === Infinity || Math.abs(to) === Infinity || to < from)
              return invalidContinuousContactTime(window);
            if (
              maximumBracket !== undefined &&
              (maximumBracket <= 0 || maximumBracket === Infinity)
            )
              return invalidContinuousContactTime(maximumBracket, "maximumBracket");
            if (from === to) return { success: true, value: { type: "clear" } };
            if (from < start) return unresolved(window, "coverage");
            if (from > end) return unresolved(window, "coverage");
            const initial: IRoundState | undefined = read(from);
            if (initial === undefined) return unresolved(window, "resolution");
            if (initial.sign <= 0)
              return hit(
                from,
                initial,
                initial.sign === 0 ? "initial-touch" : "initial-overlap",
                { start: from, end: from },
              );
            if (analytic) {
              if (
                affine !== undefined &&
                affine.compare(from) < 0 &&
                affine.compare(to) > 0
              ) {
                const bracket: IAutoMovieMotionInterval = { ...affine.bracket };
                if (bracket.end < to) {
                  const upper: IRoundState = read(bracket.end)!;
                  if (upper.sign <= 0)
                    return hit(bracket.end, upper, affine.contact, bracket);
                }
                return hit(
                  bracket.start,
                  bracket.start === from ? initial : read(bracket.start)!,
                  affine.contact,
                  bracket,
                );
              }
              const root: IPolynomialEntry | undefined =
                polynomial[firstEndingAfter(polynomial, from)];
              if (root !== undefined && root.start < to) {
                const bracket: IAutoMovieMotionInterval = {
                  start: root.start,
                  end: root.end,
                };
                if (root.contact === "resolution")
                  return unresolved(bracket, "resolution");
                if (root.start === root.end)
                  return hit(root.end, read(root.end)!, root.contact, bracket);
                if (root.end < to) {
                  const upper: IRoundState = read(root.end)!;
                  if (upper.sign <= 0)
                    return hit(root.end, upper, root.contact, bracket);
                }
                return hit(
                  root.start,
                  root.start === from ? initial : read(root.start)!,
                  root.contact,
                  bracket,
                );
              }
              return to <= end
                ? { success: true, value: { type: "clear" } }
                : unresolved({ start: end, end: to }, "coverage");
            }
            const until: number = Math.min(to, end);
            const result: Result =
              maximumBracket === undefined
                ? advanceContact(
                    travel,
                    read,
                    hit,
                    initial,
                    radius,
                    radiusSquare,
                    from,
                    until,
                  )
                : encloseContact(
                    travel,
                    read,
                    hit,
                    initial,
                    radius,
                    radiusSquare,
                    { start: from, end: until },
                    maximumBracket,
                  );
            return result.value.type === "clear" && until < to
              ? unresolved({ start: until, end: to }, "coverage")
              : result;
          },
        },
      };
    },
  };
}
