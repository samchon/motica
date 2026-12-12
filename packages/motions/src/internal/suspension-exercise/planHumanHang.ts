import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanSupport,
  IAutoMovieMotionTarget,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import type { IStationaryHangOpening } from "../container-opening/IStationaryHangOpening";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { planHangBraced } from "../locomotion/planHangBraced";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { UP } from "../reference-frames/UP";
import type { ISupportTrajectoryTrajectory } from "../support-contacts/ISupportTrajectoryTrajectory";
import { planSupport } from "../support-contacts/planSupport";
import { HANG_HELD } from "./HANG_HELD";
import type { IHangParentRead } from "./IHangParentRead";
import type { IHangStaged } from "./IHangStaged";
import type { IHangStanced } from "./IHangStanced";
import { bracedHangStances } from "./bracedHangStances";
import { frictionalHang } from "./frictionalHang";
import { hangStagedAt } from "./hangStagedAt";
import { prepareHangParentRead } from "./prepareHangParentRead";
import { stanceHangHolds } from "./stanceHangHolds";

type IHangResult = IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null>;
type ISupportResult = ReturnType<typeof planSupport>;

/**
 * A hang's plan: its stances' holds staged by name and solved by the support
 * law, or in closed form for a rigid frame braced by both hands and both feet.
 * A fixed station requires the planned point to stay on its authored prop.
 */
export function planHumanHang(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IHang<string>,
  stationaryHandWaypoints?: (
    before: IAutoMovieVector3,
    after: IAutoMovieVector3,
  ) => readonly IAutoMovieVector3[],
  fixedStations: boolean | IStationaryHangOpening = false,
): IHangResult {
  if (props.stances.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "stances",
      value: 0,
      reason: "a hang needs a stance to hang in",
      fix: "give at least one stance with its holds",
    }, context.offset, context.entry.posture.root);
  const opening: IStationaryHangOpening | undefined =
    typeof fixedStations === "object" ? fixedStations : undefined;
  const ordinary: boolean = stationaryHandWaypoints === undefined && !fixedStations;
  const paired: IHangParentRead | undefined =
    ordinary && props.braced !== true ? prepareHangParentRead(context, props.stances) : undefined;
  let planned: IAutoMovieResult<ISupportResult, IAutoMovieMotionError, null>;
  try {
    planned = readHumanValidation(context, prepare);
  } finally {
    paired?.release();
  }
  if (!planned.success) return planned;
  const supported: ISupportResult = planned.value;
  const action: IAutoMovieMotionHumanActionPlan | null = supported.value;
  if (action === null) return noHumanMotionValue(supported);
  const measured: IAutoMovieResult<ReturnType<typeof frictionalHang>, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ReturnType<typeof frictionalHang> => frictionalHang(context, props, action));
  const checked: ReturnType<typeof frictionalHang> = measured.success ? measured.value : measured;
  const warnings: IAutoMovieMotionError[] = [...(supported.warnings ?? []), ...(checked.warnings ?? [])];
  const notices: Pick<IHangResult, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (supported.success) return { ...checked, ...notices };
  if (checked.success) return { ...supported, value: checked.value, ...notices };
  return { ...supported, value: checked.value, errors: [...supported.errors, ...checked.errors], ...notices };

  function prepare(): ISupportResult {
    const positioned: ReturnType<typeof stanceHangHolds> =
      stanceHangHolds(paired?.context ?? context, props, opening);
    if (!positioned.success) return positioned;
    const { stances, staged: places, end }: IHangStanced = positioned.value;
    const observations: IAutoMovieMotionError[] = [...(positioned.warnings ?? [])];
    const fixed: Map<IHangStaged, IAutoMovieRigidTransform> = new Map();
    if (!ordinary)
      for (const place of places) {
        const reading: ReturnType<IHangStaged["frame"]> = place.frame(0);
        if (!reading.success) return withContactWarnings(reading, { warnings: observations });
        observations.push(...(reading.warnings ?? []));
        fixed.set(place, reading.value);
      }
    // A rigid frame braced by both hands and both feet in every stance is
    // planned in closed form; any other hang by the support law's keys.
    if (props.braced === true && stationaryHandWaypoints === undefined && !fixedStations) {
      const braced: ReturnType<typeof bracedHangStances> = bracedHangStances(
        context,
        props,
        places,
      );
      if (!braced.success) return withContactWarnings(braced, { warnings: observations });
      observations.push(...(braced.warnings ?? []));
      if (braced.value !== null)
        return withContactWarnings({ success: true, value: planHangBraced(context, props.phases.clock, braced.value) }, { warnings: observations });
    }
    // The last stance holds to the phases' end as one more stance on the same
    // holds, so the support law's own clock lasts the phases.
    const rest: number = props.phases.end - end;
    const last: IAutoMovieMotionHumanSupport.IStance = stances.at(-1)!;
    const trajectory: ISupportTrajectoryTrajectory | undefined =
      ordinary
      ? undefined
      : {
          ...(fixedStations
            ? {
                fixedStation: (contact: IAutoMovieMotionHumanSupport.IContact): boolean =>
                  contact.target !== "on" && contact.target?.kind === "prop",
                ...(opening === undefined ? {} : { openingStance: true }),
              }
            : {}),
          via(
            before: IAutoMovieMotionHumanSupport.IContact,
            after: IAutoMovieMotionHumanSupport.IContact,
          ): readonly IAutoMovieVector3[] | undefined {
            if (stationaryHandWaypoints === undefined ||
              !after.part.endsWith("Hand") || before.target === "on" || before.target?.kind !== "prop" ||
              after.target === "on" || after.target?.kind !== "prop") return undefined;
            const start: IHangStaged | undefined = hangStagedAt(places, before.target.subject, before.target.point);
            const finish: IHangStaged | undefined = hangStagedAt(places, after.target.subject, after.target.point);
            return start === undefined || finish === undefined
              ? undefined
              : stationaryHandWaypoints(fixed.get(start)!.position, fixed.get(finish)!.position);
          },
        };
    const support: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IParams> = {
      ...context,
      prepareAim: (
        target: IAutoMovieMotionTarget,
      ): ReturnType<typeof context.prepareAim> => {
        if (target.kind !== "prop") return context.prepareAim(target);
        const place: IHangStaged | undefined = hangStagedAt(places, target.subject, target.point);
        if (place === undefined) return context.prepareAim(target);
        const stationary: IAutoMovieRigidTransform | undefined = fixed.get(place);
        return (t: number): ReturnType<ReturnType<typeof context.prepareAim>> => {
          const reading: ReturnType<IHangStaged["frame"]> = stationary === undefined
            ? place.frame(t - context.offset)
            : { success: true, value: stationary };
          if (!reading.success) return reading;
          const frame: IAutoMovieRigidTransform = reading.value;
          return { ...reading, value: {
            point: frame.position,
            normal: AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP),
          } };
        };
      },
      params: {
        stances:
          rest > 0
            ? [
                ...stances,
                {
                  contacts: last.contacts.map(
                    (
                      contact: IAutoMovieMotionHumanSupport.IContact,
                    ): IAutoMovieMotionHumanSupport.IContact => ({
                      part: contact.part,
                      target: contact.target,
                      kind: contact.kind,
                    }),
                  ),
                  duration: rest,
                  event: HANG_HELD,
                  ...(last.prefer === undefined ? {} : { prefer: last.prefer }),
                  ...(last.turn === undefined ? {} : { turn: last.turn }),
                },
              ]
            : stances,
      },
    };
    return withContactWarnings(planSupport(support, trajectory, props.braced === true), { warnings: observations });
  }
}
