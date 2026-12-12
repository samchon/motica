import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedHold,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { prepareHumanLevelTrack } from "../prepared-tracks/prepareHumanLevelTrack";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";

/** Prepare a carried prop only when each authored hand has its grip at entry. */
export function prepareCustodyCarry<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.ICarry<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const motionEnd: number = props.phases.end;
  const helds: IAutoMovieMotionHumanHeld.IHeld[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const side of props.sides) {
    const held: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(context, side, props.prop);
    warnings.push(...(held.warnings ?? []));
    if (held.success) helds.push(held.value);
    else errors.push(...held.errors);
  }
  const metadata: Pick<IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, value: null, errors, ...metadata };
  const value: ReturnType<typeof prepareHumanPart> = prepareHumanPart({
    tracks: props.orientation === "upright"
      ? helds.map((held) =>
          prepareHumanLevelTrack({
            start,
            end,
            bone: `${held.side}Hand`,
            axis: AutoMovieEngineQuaternion.rotateVector(held.frame.rotation, {
              x: 0,
              y: 1,
              z: 0,
            }),
          }),
        )
      : [],
    contacts: helds.map(
      (held: IAutoMovieMotionHumanHeld.IHeld): IAutoMovieMotionHumanPreparedContact =>
        humanCustodyGrip(
          held.side,
          props.prop,
          start / motionEnd,
          end / motionEnd,
        ),
    ),
    holds: helds.map(
      (held: IAutoMovieMotionHumanHeld.IHeld): IAutoMovieMotionHumanPreparedHold => ({
        ...humanHeldHold(context, held),
        start: start / motionEnd,
      }),
    ),
  });
  return { success: true, value, ...metadata };
}
