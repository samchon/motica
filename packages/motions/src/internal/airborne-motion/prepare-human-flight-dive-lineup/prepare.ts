import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMotionBound,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareAssembleHumanPosture } from "../../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanFlightIncoming } from "../prepareHumanFlightIncoming";
import type { IHipOffset as IPrepareHumanFlightDiveLineupHipOffset } from "./IHipOffset";
import type { IPreparedDive as IPrepareHumanFlightDiveLineupPreparedDive } from "./IPreparedDive";
import type { ISpan as IPrepareHumanFlightDiveLineupSpan } from "./ISpan";
import { MARKERS as PREPARE_HUMAN_FLIGHT_DIVE_LINEUP_MARKERS } from "./MARKERS";
import { direct as prepareHumanFlightDiveLineupDirect } from "./direct";
import { prepareHipOffset } from "./prepareHipOffset";
import { prepareLineupReader } from "./prepareLineupReader";
import { refuse as prepareHumanFlightDiveLineupRefuse } from "./refuse";

/** Bind direct airborne shape keys to the measured hands-first entry path. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  props: Omit<IAutoMovieMotionHumanFlight.IWaterEntry, "takeoff" | "velocity"> & { velocity?: IAutoMovieVector3 },
  measure: (props: IAutoMovieMotionHumanFlight.IWaterEntry) => IAutoMovieResult<IAutoMovieMotionHumanFlight.IWaterEntryPrepared, IAutoMovieMotionError, null>,
): IAutoMovieResult<IPrepareHumanFlightDiveLineupPreparedDive, IAutoMovieMotionError, null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const { release, water, gravity = AutoMovieEngineGravity.STANDARD } = props;
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> = prepareAssembleHumanPosture(
    body,
  );
  const bonesAt: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    PREPARE_HUMAN_FLIGHT_DIVE_LINEUP_MARKERS,
  );
  const offset: IPrepareHumanFlightDiveLineupHipOffset = prepareHipOffset(
    body,
    assemble,
  );
  const arrived = prepareHumanFlightIncoming(context, release);
  if (!arrived.success) return arrived;
  const incoming = arrived.value;
  const takeoff: IAutoMovieMotionHumanPosture = incoming.posture;
  const velocity: IAutoMovieVector3 = props.velocity ?? incoming.motion?.(offset.point) ?? context.entry.velocity.linear;
  const measured = measure({
    ...props,
    takeoff,
    velocity,
  });
  if (!measured.success) return withContactWarnings(measured, arrived);
  const entry = measured.value;
  const prepared = prepareHumanFlightDiveLineupDirect(entry.posture);
  if (!prepared.success) return withContactWarnings(prepared, arrived, measured);
  const shape = prepared.value;
  const finalOffset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    shape.root,
    entry.hips,
  );
  const longest: number = Math.max(
    ...PREPARE_HUMAN_FLIGHT_DIVE_LINEUP_MARKERS.map(lever),
  );
  return withContactWarnings({ ...prepared, value: {
    entry,
    prepareLineup: prepareLineupReader(
      {
        offset: context.offset,
        release,
        takeoff,
        shape,
        hipsAt: entry.hipsAt,
        entryTime: entry.time,
        finalOffset,
      },
      offset.pose,
      clear,
    ),
  } }, arrived, measured);

  function lever(marker: AutoMovieHumanoidBone): number {
    let length: number = 0;
    let bone: AutoMovieHumanoidBone = marker;
    while (bone !== "hips") {
      const index: number = AutoMovieEngineBoneIndex[bone];
      const parent: AutoMovieHumanoidBone | null = body.bones[index]!.parent;
      if (parent === null) break;
      length += AutoMovieEngineVector3.distance(body.rest[index]!, body.rest[AutoMovieEngineBoneIndex[parent]]!);
      bone = parent;
    }
    return length;
  }

  function clear(
    span: IPrepareHumanFlightDiveLineupSpan, start: number, angular: number,
  ): ReturnType<typeof prepareHumanFlightDiveLineupRefuse> | undefined {
    const vertical: number = Math.max(
      Math.abs(velocity.y - gravity * (start - release)),
      Math.abs(velocity.y - gravity * (span.end - release)),
    );
    const speed: number = AutoMovieEngineMotionBound.chainSpeed(
      vertical,
      [angular],
      [longest],
    )!;
    // Conservative advancement with the FCL angular lever bound already
    // implemented by AutoMovieEngineMotionBound.chainSpeed.
    for (let time: number = start;;) {
      const shown: IAutoMovieResolvedBones = bonesAt(
        assemble(span.at(time)).pose,
      );
      const point = PREPARE_HUMAN_FLIGHT_DIVE_LINEUP_MARKERS.reduce((lowest, bone) => {
        const marker = shown[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
        return marker.y < lowest.y ? marker : lowest;
      }, shown[AutoMovieEngineBoneIndex[PREPARE_HUMAN_FLIGHT_DIVE_LINEUP_MARKERS[0]!]]!.worldPosition);
      const gap: number = point.y - water;
      if (gap <= AutoMovieEngineFilmTolerance.REFINEMENT)
        return prepareHumanFlightDiveLineupRefuse("line-up", time, "a displayed marker reaches the water before the dry line-up", context.offset + time, point);
      if (time === span.end) return undefined;
      const next: number = Math.min(span.end, time + gap / (2 * speed));
      if (next === time) return prepareHumanFlightDiveLineupRefuse("line-up", time, "the dry interval cannot be certified at the current clock resolution", context.offset + time, point);
      time = next;
    }
  }
}
