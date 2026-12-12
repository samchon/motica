import {
  AutoMovieEngineQuaternion,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { admitHumanEntryBase } from "../../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../../action-entry/requireHumanEntryFreeHand";
import { composeHumanPropSite } from "../../object-articulation/composeHumanPropSite";
import { prepareHumanObjectAffordance } from "../../object-articulation/prepareHumanObjectAffordance";
import { prepareReadPreparedScalar } from "../../prepared-track-sampling/prepareReadPreparedScalar";
import { prepareHumanCurve } from "../../prepared-tracks/prepareHumanCurve";
import { UP } from "../../reference-frames/UP";
import { HUMAN_RIDE_TAKE } from "../../rider-placement/riding/HUMAN_RIDE_TAKE";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Bind one prepared articulation clock to the machine and the seated contact reader. */
export function prepareMachineRide(
  context: IAutoMovieMotionHumanActionContext,
  sites: IAutoMovieMotionHumanGymMachine.ISites,
  phases: IAutoMovieMotionHumanPhases<string>,
  joints: readonly IMachineTravel[],
  decisive: string,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const seated: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["seated"]);
  if (!seated.success) return seated;
  const entered: typeof seated.value = seated.value;
  if (entered.kind !== "seated" || entered.seat?.carrier !== sites.on || entered.seat?.point !== sites.seat)
    return refused({
      kind: "base", axis: "seat", value: sites.seat,
      reason: "the rider must enter on the declared machine seat",
      fix: "sit on the same machine and seat before the cycle begins",
    });
  for (const side of ["left", "right"] as const) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: `hands.${side}` });
    if (!free.success) return free;
  }
  const ready: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("ready", phases.time("ready"), {
    kind: "range", minimum: HUMAN_RIDE_TAKE, maximum: null, unit: "s",
  });
  if (!ready.success) return humanValidationFailure(context, ready.errors);
  const machine: IAutoMovieMotionHumanPropReader = context.prop(sites.on);
  if (machine.prop.fixed !== true || machine.prop.articulate === undefined)
    return refused({
      kind: "affordance", axis: "on", value: sites.on,
      reason: "the equipment must expose its own articulations on a fixed base",
      fix: "stage a fixed rowing ergometer or exercise bike with its moving parts",
    });
  const named: ReadonlyMap<string, IAutoMovieAffordance> = new Map(machine.prop.affordances?.map(
    (site: IAutoMovieAffordance): readonly [string, IAutoMovieAffordance] => [site.id, site],
  ));
  if (sites.feet.left === sites.feet.right || sites.hands.left === sites.hands.right)
    return refused({
      kind: "affordance", axis: "on", value: sites,
      reason: "each foot and hand needs its own station on the machine",
      fix: "name the separate left and right material sites",
    });
  const started: Readonly<Record<string, number>> = machine.state?.(context.offset) ?? {};
  const drives: IAutoMovieMotionHumanPreparedDrive[] = [];
  for (const { id, kind, keys, followers } of joints) {
      const joint: IAutoMovieAffordance | undefined = named.get(id);
      if (joint?.kind !== kind)
        return refused({
          kind: "affordance", axis: id, value: joint?.kind,
          reason: `the mechanism requires a declared ${kind}`,
          fix: "name the modeled articulation",
        });
      for (const site of followers)
        if (named.get(site)?.rides !== id)
          return refused({
            kind: "affordance", axis: id, value: site,
            reason: "the material site must ride the driven joint",
            fix: "name the support that the modeled mechanism actually moves",
          });
      const origin: number = started[id] ?? 0;
      const absolute: AutoMovieEngineMotionKeyCurve.IKey[] = keys.map(
        (key: AutoMovieEngineMotionKeyCurve.IKey): AutoMovieEngineMotionKeyCurve.IKey => ({ ...key, value: origin + key.value }),
      );
      if (kind === "slider")
        for (const key of absolute) {
          const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(id, key.value, {
            kind: "range", minimum: 0, maximum: joint.travel ?? 0, unit: "m", open: "both",
          });
          if (!admitted.success) return humanValidationFailure(context, admitted.errors, key.time);
        }
      drives.push({ prop: sites.on, articulation: id, travel: prepareHumanCurve({ type: "scalar", keys: absolute }) });
  }
  const read: readonly IReadMachineDrive[] = drives.map(
    ({ articulation, travel }: IAutoMovieMotionHumanPreparedDrive): IReadMachineDrive => ({
      articulation,
      at: prepareReadPreparedScalar(travel),
    }),
  );
  const state = (film: number): Readonly<Record<string, number>> => {
    const values: Record<string, number> = { ...started };
    for (const { articulation, at } of read) values[articulation] = at(film - context.offset);
    return values;
  };
  const bodyReader: IAutoMovieMotionHumanPropReader = {
    ...machine,
    state,
    prop: {
      ...machine.prop,
      point(id: string): (t: number, travel: Readonly<Record<string, number>>) => IAutoMovieMotionHumanProp.IPlacedPoint | undefined {
        const material = prepareHumanObjectAffordance(machine.prop, id);
        if (material.articulated === undefined) return machine.prop.point?.(id) ?? (() => undefined);
        return (film: number, travel: Readonly<Record<string, number>>): IAutoMovieMotionHumanProp.IPlacedPoint | undefined => {
          const site: IAutoMovieAffordance | undefined = material.articulated!(travel);
          if (site === undefined) return undefined;
          const posed = composeHumanPropSite(machine.frame(film), site.frame.translation, site.frame.rotation);
          return {
            point: posed.position, rotation: posed.rotation,
            normal: AutoMovieEngineQuaternion.rotateVector(posed.rotation, UP),
          };
        };
      },
    },
  };
  const fitted: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> = AutoMovieMotionHumanBase.seatedRide({
    ...context,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => subject === sites.on ? bodyReader : context.prop(subject),
  }, {
    on: sites.on, seat: sites.seat, feet: sites.feet, hands: sites.hands,
    duration: phases.end, placeFeet: true,
  });
  const driven: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({ drives });
  if (!fitted.success) {
    if (fitted.value === null) return { ...fitted, value: null };
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: fitted.value.phases,
      base: fitted.value.base,
      parts: [driven, { ...fitted, value: null }],
    });
  }
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { ...fitted, value: fitted.value.base },
    parts: [driven],
    decisive,
  });

  function refused(finding: IHumanMotionAbortProps): ReturnType<typeof humanValidationFailure> {
    return humanValidationFailure(context, [finding]);
  }
}

interface IMachineTravel {
  id: string;
  kind: "crank" | "slider";
  keys: readonly AutoMovieEngineMotionKeyCurve.IKey[];
  followers: readonly string[];
}

interface IReadMachineDrive {
  articulation: string;
  at: ReturnType<typeof prepareReadPreparedScalar>;
}
