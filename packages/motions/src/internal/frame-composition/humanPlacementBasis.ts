import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import type { HumanPerformanceFrameReader } from "../human-performance-reading/HumanPerformanceFrameReader";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { preparePosedHumanFrame } from "./preparePosedHumanFrame";

/** Private hook for a carrier whose tracks are independent of a later fit. */
export const HUMAN_PLACEMENT_BASIS: unique symbol = Symbol("humanPlacementBasis");

export interface IHumanPlacementBasisContext {
  [HUMAN_PLACEMENT_BASIS]?: <T>(
    context: IAutoMovieMotionHumanActionContext,
    duration: number,
    fit: (borrowed: () => boolean) => T,
  ) => T;
}

interface IPlacedBasis {
  read: HumanPerformanceFrameReader;
  start: number;
  end: number;
  borrowed: boolean;
}

const bases: WeakMap<IAutoMovieMotionHumanSegment.IPerson, IPlacedBasis> = new WeakMap();

/** Share the current placement's actual basis only while its dependent fit runs. */
export function prepareHumanPlacementBasis(
  person: IAutoMovieMotionHumanSegment.IPerson,
): NonNullable<IHumanPlacementBasisContext[typeof HUMAN_PLACEMENT_BASIS]> {
  return (context, duration, fit) => {
    let read: ReturnType<typeof prepareHumanBeneath> | undefined;
    let posed: ReturnType<typeof preparePosedHumanFrame> | undefined;
    const basis: IPlacedBasis = {
      start: context.offset,
      end: context.offset + duration,
      borrowed: false,
      read: (time) => {
        const posture = (read ??= prepareHumanBeneath(context, duration))(time - context.offset);
        return { time, posture, pose: (posed ??= preparePosedHumanFrame(context.body))(posture), fits: undefined };
      },
    };
    const previous: IPlacedBasis | undefined = bases.get(person);
    bases.set(person, basis);
    try {
      return fit(() => basis.borrowed);
    } finally {
      if (previous === undefined) bases.delete(person);
      else bases.set(person, previous);
    }
  };
}

/** Read independent carrier tracks of an occurrence that is being fitted. */
export function readHumanPlacementBasis(
  person: IAutoMovieMotionHumanSegment.IPerson,
  time: number,
): ReturnType<HumanPerformanceFrameReader> | undefined {
  const basis: IPlacedBasis | undefined = bases.get(person);
  if (basis === undefined || time <= basis.start) return undefined;
  basis.borrowed = true;
  return basis.read(Math.min(time, basis.end));
}
