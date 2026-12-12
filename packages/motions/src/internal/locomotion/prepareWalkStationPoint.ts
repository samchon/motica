import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineRandom,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanWalkStation,
  IAutoMovieRandom,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPrepared as IHumanFormationPrepared } from "../ensemble/human-formation/IPrepared";
import { local as humanFormationLocal } from "../ensemble/human-formation/local";
import { place as humanFormationPlace } from "../ensemble/human-formation/place";
import type { IWalkStationWalkStationPointDress } from "./IWalkStationWalkStationPointDress";
import { WALK_STATION_DRESS_FREQUENCY } from "./WALK_STATION_DRESS_FREQUENCY";

/**
 * The point a walk's station keeps at a film second: its slot, moved by the
 * member's slow dress deviation when the station carries one.
 * @param context The walk's context.
 * @param station The station.
 * @param prepared The station's prepared formation.
 * @param end The admitted station end on the film clock.
 * @returns The slot's floor point at a second.
 */
export function prepareWalkStationPoint(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWalkStation.IStationed>,
  station: IAutoMovieMotionHumanFormation.IStation,
  prepared: IHumanFormationPrepared,
  end: number,
): IAutoMovieResult<(t: number) => IAutoMovieVector3, IAutoMovieMotionError, null> {
  const dress: IWalkStationWalkStationPointDress | undefined = station.dress;
  if (dress === undefined || dress.bound <= 0) {
    const slot: ReturnType<typeof prepared.slot> = prepared.slot(station.slot);
    if (!slot.success) return slot;
    return { ...slot, value: (t: number): IAutoMovieVector3 => slot.value(t).at };
  }

  // A slow deviation from the slot along each of the frame's axes, smooth and zero where the station begins and ends (`seededSmoothNoise`), swinging at most `DRESS_FREQUENCY` hertz.
  const admitted: ReturnType<typeof humanFormationLocal> = humanFormationLocal(
    station.formation,
    station.slot,
  );
  if (!admitted.success) return admitted;
  const local: IAutoMovieMotionHumanFormation.ILocal = admitted.value;
  const { offset: start }: Pick<IAutoMovieMotionHumanActionContext, "offset"> = context;
  const span: number = Math.max(
    end - start,
    1e-6,
  );
  const random: IAutoMovieRandom = AutoMovieEngineRandom.createRandom(
    dress.seed,
  );
  const lateral: (ratio: number) => number =
    AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
      random.stream("lateral"),
      span,
      WALK_STATION_DRESS_FREQUENCY,
    );
  const depth: (ratio: number) => number =
    AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
      random.stream("depth"),
      span,
      WALK_STATION_DRESS_FREQUENCY,
    );
  const point: (t: number) => IAutoMovieVector3 = (t: number): IAutoMovieVector3 => {
    const u: number = (t - start) / span;
    return humanFormationPlace(prepared.frame(t), {
      lateral: local.lateral + dress.bound * lateral(u),
      depth: local.depth + dress.bound * depth(u),
    });
  };
  return { ...admitted, value: point };
}
