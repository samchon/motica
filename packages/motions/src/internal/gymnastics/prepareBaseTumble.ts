import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareScalarProgress } from "../phase-clock/prepareScalarProgress";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareHumanMaterialContactFloor } from "../material-contact/posture/prepareHumanMaterialContactFloor";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Rotate a fixed shape about an exterior point already bearing on level ground. */
export function prepareBaseTumble<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ITumble<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry }: typeof context = context;
  const { phases, axis, turns }: typeof props = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  if (turns === 0)
    return refuseHumanMotion({
      kind: "parameter", axis: "turns", value: turns,
      reason: "the spin needs a nonzero turn count",
      fix: "give a signed count of turns",
    }, context.offset, entry.posture.root);
  if (!(0 <= start && start < end && end <= phases.end))
    return refuseHumanMotion({
      kind: "parameter", axis: "end", value: end,
      reason: "the spin needs a nonempty window inside the action",
      fix: "order start and end within the phases",
    }, context.offset, entry.posture.root);
  if (axis !== "vertical" || props.posture !== undefined || props.slope !== undefined)
    return refuseHumanMotion({
      kind: "affordance", axis: "axis", value: axis,
      reason: "only a vertical spin inherits one invariant exterior pivot",
      fix: "use the vertical axis with the displayed shape on level ground",
    }, context.offset, entry.posture.root);
  if (entry.base.kind !== "lying" || (context.beneath?.length ?? 0) !== 0)
    return refuseHumanMotion({
      kind: "base", axis: "base", value: entry.base.kind,
      reason: "the spin starts on a fixed lying base",
      fix: "enter lying on the named pivot",
    }, context.offset, entry.posture.root);
  const bearing: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    entry.supports.find((contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
      contact.support.kind === "ground" &&
      (props.on === undefined ? contact.part === "back" : contact.region === props.on),
    );
  if (bearing === undefined || bearing.support.kind !== "ground") return refusePivot();
  const height: number = bearing.support.height ?? 0;
  const entered: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> = prepareHumanBeneathObservation(context)(0);
  if (!entered.success) return entered;
  const pose: IAutoMovieMotionHumanPosture = entered.value;
  const bones: readonly AutoMovieHumanoidBone[] =
    bearing.region !== undefined
      ? [body.surfaces.regions[bearing.region].bone]
      : bearing.material !== undefined
        ? [bearing.material.bone]
        : ["spine", "chest", "upperChest"];
  const material: IAutoMovieMotionHumanContactWindow.IMaterial | undefined =
    prepareHumanMaterialContactFloor(body, bones)(pose, height);
  if (material === undefined || Math.abs(material.clearance) > AutoMovieEngineFilmTolerance.SITE)
    return withContactWarnings(refusePivot(), entered);
  const about: IAutoMovieVector3 = { ...material.point, y: height };
  const progress: (time: number) => number =
    prepareScalarProgress({ from: start, to: end });
  const rotation: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 0,
    y: 1,
    z: 0,
  });
  const degrees: number = 360 * turns;
  const events: IAutoMovieMotionEvent[] = [];
  for (let i: number = 1; i <= Math.abs(turns); i++) {
    const share: number = i / Math.abs(turns);
    const time: number = share === 1
      ? end
      : AutoMovieEngineMath.bracketedRoot(
          (time: number): number => progress(time) - share,
          start,
          end,
          1e-9,
        );
    events.push({ name: `turn${i}`, time });
  }
  const terminal: IAutoMovieMotionHumanPosture = turned(degrees);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    end: phases.end,
    events,
    contacts: [{ ...bearing, kind: "bear", material, start: 0, end: 1 }],
    base: entry.base,
    hands: ["left", "right"],
    posture: (time: number): IAutoMovieMotionHumanPosture =>
      time <= start
        ? pose
        : time >= end
          ? terminal
          : turned(degrees * progress(time)),
  });
  return { ...entered, value };

  function turned(angle: number): IAutoMovieMotionHumanPosture {
    return { ...pose, rotation: { about, turn: rotation(angle) } };
  }
  function refusePivot(): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "reach",
      axis: "on",
      value: props.on ?? "back",
      reason: "the named pivot is not an exterior ground contact of the displayed body",
      fix: "enter lying with the named region touching the ground",
    }, context.offset, entry.posture.root);
  }
}
