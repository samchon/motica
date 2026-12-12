import type {
  IAutoMovieResult,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieResolveContactEventsPolynomialPath,
} from "@automovie/interface";

import {
  MOTION_KEY_ONE,
  makeMotionKeyFraction,
  subtractMotionKeyFractions,
  toMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import type { AxisReader } from "./AxisReader";
import type { FractionVector } from "./FractionVector";
import type { IHermiteCell } from "./IHermiteCell";
import type { IHermiteCenterPath } from "./IHermiteCenterPath";
import type { IRoundShape } from "./IRoundShape";
import type { RefusedPath } from "./RefusedPath";
import type { Scalar } from "./Scalar";
import { addScaled } from "./addScaled";
import { asVector } from "./asVector";
import { cellFraction } from "./cellFraction";
import { center } from "./center";
import { difference } from "./difference";
import { evaluateCubic } from "./evaluateCubic";
import { firstEndingAfter } from "./firstEndingAfter";
import { pathRefusal } from "./pathRefusal";
import { prepareTranslatedAxis } from "./prepareTranslatedAxis";
import { scaleVector } from "./scaleVector";
import { vector } from "./vector";

/** Binds the exact power form of the glTF cubic Hermite translation. */
export function prepareHermiteCenter(
  path: IAutoMovieResolveContactEventsPolynomialPath,
  shape: IRoundShape,
  axis: string,
): IAutoMovieResult.ISuccess<IHermiteCenterPath, never> | RefusedPath {
  const rotated: FractionVector | undefined = center(
    { position: { x: 0, y: 0, z: 0 }, rotation: path.rotation },
    shape.offset,
  );
  if (rotated === undefined)
    return pathRefusal(`${axis}.rotation`, 0, "Supply a finite nonzero rotation.");
  if (path.intervals.length === 0)
    return pathRefusal(
      `${axis}.intervals`,
      0,
      "Supply at least one Hermite cell.",
    );
  const cells: IHermiteCell[] = [];
  let previous: readonly number[] | undefined;
  function xyz(values: readonly number[]): boolean {
    return (
      values.length === 3 &&
      !values.some((value: number): boolean => Math.abs(value) === Infinity)
    );
  }
  for (const [index, interval] of path.intervals.entries()) {
    const {
      start,
      end,
      startState,
      endState,
      first,
      last,
    }: IAutoMovieMotionTrajectoryInterval = interval;
    const address: string = `${axis}.intervals[${index}]`;
    if (
      Math.abs(start) === Infinity ||
      Math.abs(end) === Infinity ||
      end <= start ||
      (index !== 0 && cells[index - 1]!.end !== start)
    )
      return pathRefusal(
        address,
        start,
        "Supply contiguous positive finite cells.",
      );
    if (![startState, endState, first, last].every(xyz))
      return pathRefusal(address, index, "Supply finite XYZ states and rates.");
    if (
      previous !== undefined &&
      !previous.every(
        (value: number, i: number): boolean => value === startState[i],
      )
    )
      return pathRefusal(
        address,
        start,
        "Match the shared translation at the knot.",
      );
    previous = endState;
    const p: FractionVector = vector(asVector(startState));
    const q: FractionVector = vector(asVector(endState));
    const epoch: Scalar = toMotionKeyFraction(start);
    const duration: Scalar = subtractMotionKeyFractions(
      toMotionKeyFraction(end),
      epoch,
    );
    const v: FractionVector = scaleVector(vector(asVector(first)), duration);
    const w: FractionVector = scaleVector(vector(asVector(last)), duration);
    const displacement: FractionVector = difference(q, p);
    cells.push({
      start,
      end,
      epoch,
      duration,
      coefficients: [
        addScaled(p, rotated, MOTION_KEY_ONE),
        v,
        difference(
          scaleVector(displacement, makeMotionKeyFraction(3n)),
          addScaled(w, v, makeMotionKeyFraction(2n)),
        ),
        addScaled(
          addScaled(v, w, MOTION_KEY_ONE),
          displacement,
          makeMotionKeyFraction(-2n),
        ),
      ],
    });
  }
  function at(t: number): FractionVector {
    const index: number = Math.min(
      cells.length - 1,
      firstEndingAfter(cells, t),
    );
    const cell: IHermiteCell = cells[index]!;
    return evaluateCubic(
      cell.coefficients,
      cellFraction(cell, toMotionKeyFraction(t)),
    );
  }
  const readAxis: AxisReader | undefined = prepareTranslatedAxis(
    shape,
    path.rotation,
    at,
  );
  return {
    success: true,
    value: {
      type: "polynomial-translation",
      interval: { start: cells[0]!.start, end: cells.at(-1)!.end },
      cells,
      at,
      ...(readAxis === undefined ? {} : { axis: readAxis }),
    },
  };
}
