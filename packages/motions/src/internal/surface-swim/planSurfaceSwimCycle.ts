import type {
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { humanJointsAdd } from "../action-channels/humanJointsAdd";
import { humanArmPhraseSwing } from "../arm-motion-phrases/humanArmPhraseSwing";
import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import { SURFACE_SWIM_CYCLE_COORDINATION } from "./SURFACE_SWIM_CYCLE_COORDINATION";
import { SURFACE_SWIM_CYCLE_PROPULSIVE } from "./SURFACE_SWIM_CYCLE_PROPULSIVE";
import { readSurfaceSwimPeriod } from "./readSurfaceSwimPeriod";
import { readSurfaceSwimStrokeLength } from "./readSurfaceSwimStrokeLength";
import type { ISurfaceSwimCycleProps } from "./surface-swim-cycle/ISurfaceSwimCycleProps";
import { prepareSurfaceSwimBreath } from "./surface-swim-cycle/prepareSurfaceSwimBreath";
import { prepareSurfaceSwimCrawl } from "./surface-swim-cycle/prepareSurfaceSwimCrawl";
import { prepareSurfaceSwimKicks } from "./surface-swim-cycle/prepareSurfaceSwimKicks";
import { prepareSurfaceSwimProne } from "./surface-swim-cycle/prepareSurfaceSwimProne";
import { prepareSurfaceSwimScull } from "./surface-swim-cycle/prepareSurfaceSwimScull";
import { prepareSurfaceSwimUpright } from "./surface-swim-cycle/prepareSurfaceSwimUpright";
import { surfaceSwimCycleInstants } from "./surfaceSwimCycleInstants";

/** Plan a crawl or a tread on the water plane, with its cues and variation. */
export function planSurfaceSwimCycle(
  context: IAutoMovieMotionHumanActionContext,
  props: ISurfaceSwimCycleProps,
): ReturnType<typeof composeMotionHumanAction> {
  const { entry, prone, cycles, water, modifiers } = props;
  const body: IAutoMovieMotionHumanBody = context.body;
  const cycle: IAutoMovieMotionHumanVariation.IQuantified =
    readSurfaceSwimPeriod(context, prone);
  const period: number = cycle.value * modifiers.tempo;
  const stroke: IAutoMovieMotionHumanVariation.IQuantified | undefined = prone
    ? readSurfaceSwimStrokeLength(context)
    : undefined;
  const coordination: IAutoMovieMotionHumanVariation.IQuantified | undefined =
    prone
      ? AutoMovieMotionHumanVariation.quantity(context, {
          range: {
            key: "swim.crawl.coordination",
            axis: "sequencing",
            unit: "",
            ...SURFACE_SWIM_CYCLE_COORDINATION,
            source: {
              type: "cited",
              citation:
                "Chollet, Chalies and Chatard (2000), 10.1055/s-2000-8855",
            },
          },
        })
      : undefined;
  const lag: number =
    coordination === undefined
      ? 0
      : SURFACE_SWIM_CYCLE_PROPULSIVE - coordination.value;
  const duration: number = cycles * period;
  // The chosen manner already set the period. The phase holds that duration;
  // cycle cues keep their absolute seconds in the act's named events.
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"surface" | "start" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "surface", length: duration, fixed: true, event: false },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"surface" | "start" | "end"> = clock.value;
  const primitives: IAutoMovieMotionHumanPrimitive[] = [
    {
      channels: ["root", "trunk"],
      reads: ["root", "trunk"],
      start: 0,
      end: duration,
      write: prone
        ? prepareSurfaceSwimProne(
            body,
            entry,
            water,
            period,
            stroke!.value,
            props.stationary === true,
          )
        : prepareSurfaceSwimUpright(body, entry, water),
    },
    ...prepareSurfaceSwimKicks(prone, duration, period, modifiers.extent),
    ...(prone
      ? [
          humanArmPhraseSwing("right", 0, duration, prepareSurfaceSwimCrawl(period, 0)),
          humanArmPhraseSwing("left", 0, duration, prepareSurfaceSwimCrawl(period, -lag)),
          humanJointsAdd({
            channels: ["head"],
            start: 0,
            end: duration,
            delta: prepareSurfaceSwimBreath(period),
          }),
        ]
      : [
          humanArmPhraseSwing("right", 0, duration, prepareSurfaceSwimScull(period)),
          humanArmPhraseSwing("left", 0, duration, prepareSurfaceSwimScull(period)),
        ]),
  ];
  const events: IAutoMovieMotionEvent[] = [
    ...phases.events(),
    ...surfaceSwimCycleInstants(prone, cycles, period, lag).map(
      ({
        name,
        time,
      }: IAutoMovieMotionClockInstant): IAutoMovieMotionEvent => ({
        name,
        time,
      }),
    ),
  ];
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: humanBaseStill(phases.end, entry),
    clock: phases.clock,
    primitives,
  });
  const warnings: IAutoMovieMotionError[] = [...(clock.warnings ?? []), ...(composed.warnings ?? [])];
  const notices: Pick<typeof composed, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (composed.value === null) return { ...composed, ...notices };
  const visible: NonNullable<typeof composed.value> = composed.value;
  const variations: IAutoMovieMotionHumanVariation.IUse[] = [
    ...(phases.uses ?? []),
    cycle.use,
    ...(stroke === undefined ? [] : [stroke.use]),
    ...(coordination === undefined ? [] : [coordination.use]),
  ];
  return {
    ...composed,
    value: {
      ...visible,
      events: composed.success ? events : events.filter((event: IAutoMovieMotionEvent): boolean => event.time <= visible.end),
      ...(variations.length === 0 ? {} : { variations }),
    },
    ...notices,
  };
}
