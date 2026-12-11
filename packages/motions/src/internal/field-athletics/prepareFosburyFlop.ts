import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCrossing } from "../../authoring/AutoMovieMotionHumanCrossing";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Place a one-foot launch, back-first turning flight and mat reception. */
export function prepareFosburyFlop(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSport.IFosburyFlop>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: AutoMovieMotionHumanSport.IFosburyFlop = context.params;
  const pushTime: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("push", p.push, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!pushTime.success) return pushTime;
  const absorption: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("absorb", p.absorb, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!absorption.success) return absorption;
  const push: number = pushTime.value;
  const absorb: number = absorption.value;
  const initial: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"push">> =
    AutoMovieMotionHumanPhases.sequenceResult<"push">(context, {
      phases: [{ name: "push", length: push, fixed: true, event: false }],
    });
  if (!initial.success) return initial;
  const launch: typeof initial.value = initial.value;
  const departure: ReturnType<typeof AutoMovieMotionHumanFlight.takeoff> = AutoMovieMotionHumanFlight.takeoff(context, {
    phases: launch,
    start: "start",
    time: "end",
    feet: p.takeoffFoot,
    velocity: p.velocity,
  });
  if (!departure.success) return withContactWarnings(departure, initial);
  const takeoff: IAutoMovieMotionHumanPreparedPart = departure.value;
  const under: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [takeoff]);
  const turn: Omit<IAutoMovieMotionHumanFlight.IMeasureRotate, "release"> = {
    // A half yaw reverses the pitch axis in the rotation owner's order.
    somersaults: p.twists === 0 ? -0.25 : 0.25,
    twists: p.twists,
    shape: "arch",
    velocity: p.velocity,
    land: p.to ?? p.mat,
    landing: "body",
    ...(p.to === undefined ? { landingPlacement: "height" } : {}),
  };
  const measured: IAutoMovieMotionHumanFlight.IRotateMeasure = AutoMovieMotionHumanFlight.measureRotate(under, {
    ...turn,
    release: push,
  });
  if (!measured.success) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: launch, base: withContactWarnings(departure, initial), parts: [measured], family: "fosburyFlop",
  });
  type Phase = "push" | "flight" | "landing";
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase>> =
    AutoMovieMotionHumanPhases.sequenceResult<Phase>(context, {
      phases: [
        { name: "push", length: push, fixed: true, event: false },
        { name: "flight", length: measured.value.duration, fixed: true },
        { name: "landing", length: absorb, fixed: true, event: false },
      ],
    });
  if (!clock.success) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: launch,
    base: withContactWarnings(departure, initial),
    parts: [withContactWarnings(clock, measured)],
    family: "fosburyFlop",
  });
  const phases: typeof clock.value = clock.value;
  const rotation: ReturnType<typeof AutoMovieMotionHumanFlight.rotate> = AutoMovieMotionHumanFlight.rotate(under, {
    ...turn,
    phases,
    start: "flight",
    end: "landing",
  });
  const landing: number = phases.time("landing");
  function base(end: number): IAutoMovieMotionHumanPreparedPart {
    const share: number = launch.end / end;
    return {
      ...takeoff,
      contacts: takeoff.contacts.map((contact: IAutoMovieMotionHumanPreparedPart["contacts"][number]): typeof contact => ({
        ...contact,
        start: contact.start * share,
        end: contact.end * share,
      })),
    };
  }
  if (!rotation.success) {
    const track: IAutoMovieMotionHumanPreparedPart["tracks"][number] | undefined = rotation.value?.tracks[0];
    const end: number = track?.type === "posture" ? track.end : launch.end;
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { end, events: (): IAutoMovieMotionEvent[] => [] },
      base: base(end),
      parts: [rotation],
      family: "fosburyFlop",
    }), initial, departure, measured, clock);
  }
  const { ends: _airborne, ...rotating }: IAutoMovieMotionHumanPreparedPart = rotation.value;
  const flying: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [takeoff, rotating]);
  const reception: ReturnType<typeof AutoMovieMotionHumanFlight.landOnMat> = AutoMovieMotionHumanFlight.landOnMat(flying, {
    phases,
    start: "flight",
    through: "landing",
    end: "end",
    mat: p.mat,
    land: "back",
    frequency: p.frequency,
    travel: p.travel,
  });
  if (!reception.success) return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { end: landing, events: (): IAutoMovieMotionEvent[] => [] },
    family: "fosburyFlop",
    base: base(landing),
    parts: [rotation, reception],
  }), initial, departure, measured, clock);
  const clearance: ReturnType<typeof AutoMovieMotionHumanCrossing.clear> =
    AutoMovieMotionHumanCrossing.clear(flying, { obstacles: [p.bar], end: landing });
  if (!clearance.success) return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { end: landing, events: (): IAutoMovieMotionEvent[] => [] },
    family: "fosburyFlop",
    base: base(landing),
    parts: [rotation, withContactWarnings(clearance, reception)],
  }), initial, departure, measured, clock);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    family: "fosburyFlop",
    base: base(phases.end),
    parts: [rotating, reception.value],
    decisive: "touchdown",
  }), initial, departure, measured, clock, rotation, reception, clearance);
}
