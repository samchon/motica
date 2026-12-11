import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanVariation,
} from "../../authoring";
import { reportHumanVariations } from "../seeded-variation/reportHumanVariations";
import { throwingThrowObject } from "../throwing/throwingThrowObject";
import type { IHeldThrow } from "./IHeldThrow";
import { DELIVERY } from "./prepare-styled-sport-ball-throw/DELIVERY";
import type { IDelivery } from "./prepare-styled-sport-ball-throw/IDelivery";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Compose a planted delivery of a held prop from a style and an aim point.
 * The performer's skill and the take's draws vary the release angle, the time
 * to release and where the wrist releases; the aim is solved from the varied
 * release, so the prop still passes through the target.
 */
export function prepareHeldThrow(
  context: IAutoMovieMotionHumanActionContext,
  props: IHeldThrow,
): ReturnType<typeof throwingThrowObject> {
  const { side, prop, point, style }: IHeldThrow = props;
  const row: IDelivery = DELIVERY[style];
  const elevation: number = props.elevation ?? row.elevation;
  // The release angle's trial spread at this skill, drawn as a bounded
  // offset about the nominal angle, so feasibility is judged on the angle.
  const spread: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: row.spread });
  const tilted: ReturnType<typeof AutoMovieMotionHumanVariation.offset> =
    AutoMovieMotionHumanVariation.offset(context, {
      key: `throwBall.${style}.elevation`,
      deviation: spread.value,
      bound: row.bound,
      dimensions: 1,
    });
  if (!tilted.success) return tilted;
  const tilt: IAutoMovieMotionHumanVariation.IOffsetted = tilted.value;
  const deliver: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: row.deliver });
  // Where the wrist releases scatters as an aimed hand's endpoint over the
  // arm's reach, within a tenth of the arm.
  const arm: number = AutoMovieMotionHumanFrame.distance(context, "arm", 1);
  const accurate: ReturnType<typeof AutoMovieMotionHumanVariation.accuracy> =
    AutoMovieMotionHumanVariation.accuracy(context, {
      distance: arm,
      target: 0,
    });
  if (!accurate.success) return withContactWarnings(accurate, tilted);
  const shifted: ReturnType<typeof AutoMovieMotionHumanVariation.offset> =
    AutoMovieMotionHumanVariation.offset(context, {
      key: `throwBall.${style}.wrist`,
      deviation: accurate.value.scatter,
      bound: 0.1 * arm,
      dimensions: 3,
    });
  if (!shifted.success) return withContactWarnings(shifted, tilted, accurate);
  const shift: IAutoMovieMotionHumanVariation.IOffsetted = shifted.value;
  const wrist: ReturnType<typeof AutoMovieMotionHumanCustody.wristRelease> =
    AutoMovieMotionHumanCustody.wristRelease(context, {
      prop,
      side,
      landmark: {
        x: row.wrist.x + shift.offset[0]! / arm,
        y: row.wrist.y + shift.offset[1]! / arm,
        z: row.wrist.z + shift.offset[2]! / arm,
      },
      point,
    });
  if (!wrist.success) return withContactWarnings(wrist, tilted, accurate, shifted);
  const { release, centre }: IAutoMovieMotionHumanCustody.IWristReleaseFrame = wrist.value;
  const aimed: ReturnType<IHeldThrow["target"]> = props.target(deliver.value);
  if (!aimed.success) return withContactWarnings(aimed, tilted, accurate, shifted, wrist);
  const target: IAutoMovieVector3 = aimed.value;
  // The nominal angle clears the line to the target by more than the
  // offset's bound, so the varied angle reaches wherever the nominal does.
  if (
    AutoMovieMotionHumanCustody.prepareElevationAim(elevation - row.bound)(
      centre,
      target,
    ) === undefined
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "target",
      value: target,
      reason: `a ${prop} released at ${elevation - row.bound} to ${elevation + row.bound} degrees, the ${style} delivery's angles, cannot reach this point`,
      fix: "use a lower aim point ahead of the release, or a higher release angle",
    }, context.offset + deliver.value, target), tilted, accurate, shifted, wrist, aimed);
  const velocity: IAutoMovieVector3 =
    AutoMovieMotionHumanCustody.prepareElevationAim(
      elevation + tilt.offset[0]!,
    )(centre, target)!;
  return withContactWarnings(throwingThrowObject(
    {
      ...context,
      params: {
        side,
        ball: prop,
        release,
        velocity,
        deliver: deliver.value,
        recover: row.recover,
        follow: row.follow * arm,
      },
    },
    [
      reportHumanVariations([
        spread.use,
        tilt.use,
        deliver.use,
        ...accurate.value.uses,
        shift.use,
      ]),
    ],
  ), tilted, accurate, shifted, wrist, aimed);
}
