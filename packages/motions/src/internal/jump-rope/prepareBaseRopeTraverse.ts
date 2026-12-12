import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRopeTraverseRope,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { readRopeEntryPair } from "../rope/readRopeEntryPair";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import type { IStationaryHangOpening } from "../container-opening/IStationaryHangOpening";
import { UP } from "../reference-frames/UP";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { prepareMonkeyTraverseEntry } from "../rope/prepareMonkeyTraverseEntry";
import type { IClock } from "../rope/rope-holds/IClock";
import type { IOn } from "../rope/rope-holds/IOn";
import type { IStep } from "../rope/rope-holds/IStep";
import { clock as ropeHoldsClock } from "../rope/rope-holds/clock";
import { on as ropeHoldsOn } from "../rope/rope-holds/on";
import { oneFootAtATime } from "../rope/rope-holds/oneFootAtATime";
import type { ILine } from "../rope/rope-line/ILine";
import { read } from "../rope/rope-line/read";
import { planHumanHang } from "../suspension-exercise/planHumanHang";
import { ROPE_TRAVERSE_MONKEY } from "./ROPE_TRAVERSE_MONKEY";
import { ROPE_TRAVERSE_TUCK } from "./ROPE_TRAVERSE_TUCK";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { ropeCourseRefusal } from "./ropeCourseRefusal";

/**
 * Traverse a level rope hand over hand, hanging below it, or in a monkey
 * crawl with both feet hooked over it behind the hands.
 *
 * From standing under the rope both hands take it, the feet leave the floor
 * one at a time into the hang, and in a monkey crawl the feet swing up over
 * the rope one at a time. The hand on the side the body travels toward leads;
 * then the rear hand passes the front one by a step (the defaults key
 * `rope.step`, arm lengths) until the front hand reaches the end, the hooked
 * feet following `rope.hooked` hip heights behind the rear hand on separate
 * sections of the rope. A hand hangs over the rope in an overhand grip, its
 * palm on the rope's top, so the wrist keeps one attitude along it. A monkey
 * crawl turns a quarter away from the travel and lies back under the rope,
 * the head toward the travel and the hooked ankles behind (the commando or
 * monkey crawl of military obstacle trajectories). A free hang tucks the hips and
 * knees clear of the floor; a monkey crawl's hooked feet shape the body
 * instead. The body is the hang
 * base's (`AutoMovieMotionHumanBase.hang`): each move's new hold bears before
 * the old one lets go.
 *
 * Each move lasts `rope.beat`, which the performer's manner varies by
 * skill and seed. Events: `grip`, `leftOff`, `hang`, in a monkey crawl
 * `hookLeft` and `hookRight`, then `move<k>` per hand move.
 * Parameter context: The action's displayed entry and prop readers.
 * Parameter p: The traverse.
 * Returns: The crossing's clock and fitted supports for composition.
 * Refuses (reach, `along`) when the distance runs past the rope's end and
 * (reach, `line`) when the rope is beyond the standing reach.
 */
export function prepareBaseRopeTraverse(
  context: IAutoMovieMotionHumanActionContext,
  p: IAutoMovieMotionHumanRopeTraverseRope | IAutoMovieMotionHumanBase.IHookedTraverseContinuation,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IPreparedRopeTraverse, IAutoMovieMotionError, IAutoMovieMotionHumanBase.IPreparedRopeTraverse | null> {
  const prepared: IAutoMovieResult<ReturnType<typeof prepareBaseRopeTraverse>, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ReturnType<typeof plan> => plan(context, p));
  return prepared.success ? prepared.value : prepared;
}

function plan(
  context: IAutoMovieMotionHumanActionContext,
  p: IAutoMovieMotionHumanRopeTraverseRope | IAutoMovieMotionHumanBase.IHookedTraverseContinuation,
): ReturnType<typeof prepareBaseRopeTraverse> {
  const monkey: boolean = p.style === "monkey";
  const fromHanging: boolean = "entry" in p && p.entry === "hanging";
  if (monkey) {
    const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, [
      fromHanging ? "hanging" : "standing",
    ]);
    if (!entered.success) return entered;
    if (!fromHanging) {
      const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
      if (!planted.success) return planted;
      for (const side of ["left", "right"] as const) {
        const free: ReturnType<typeof admitHumanEntryFreeHand> =
          admitHumanEntryFreeHand(context, { side, axis: `${side}Hand` });
        if (!free.success) return free;
      }
    }
    if (
      context.carrier !== undefined ||
      context.entry.time !== context.offset ||
      (context.beneath?.length ?? 0) !== 0
    )
      return refuseHumanMotion({
        kind: "base",
        axis: "base",
        value: context.entry.base.kind,
        reason: "the crawl needs an unlayered entry at its opening instant on fixed support",
        fix: "start the crawl directly on its staged ground or bar support",
      }, context.offset, context.entry.posture.root);
  }
  const bound: ReturnType<typeof readHumanPropBinding> | undefined =
    monkey ? undefined : readHumanPropBinding(context, p.rope);
  if (bound?.success === false) return bound;
  const reader: IAutoMovieMotionHumanPropReader | undefined =
    bound === undefined ? readHumanFrameProp(context, p.rope) : bound.value;
  if (reader === undefined)
    return refuseCrossing("rope", p.rope, "the performance has no such rope");
  const measured: ReturnType<typeof read> = read(
    { ...context, prop: (): IAutoMovieMotionHumanPropReader => reader },
    p.rope,
    p.line,
    monkey ? "fixedRigid" : undefined,
  );
  if (!measured.success) return measured;
  const line: ILine = measured.value;
  if (monkey && Math.abs(line.axis.y) >= 1e-6)
    return refuseCrossing("line", p.line, "the crawl needs a level rope");
  const entry: ReturnType<typeof prepareMonkeyTraverseEntry> | undefined = fromHanging
    ? prepareMonkeyTraverseEntry(context, p, line)
    : undefined;
  if (entry?.success === false) return entry;
  const entered: NonNullable<ReturnType<typeof prepareMonkeyTraverseEntry>["value"]> | undefined =
    entry?.value;
  const measure: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    context.body.measure;
  const stepped: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "rope.step" });
  const beat: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "rope.beat" });
  const hooked: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "rope.hooked" });
  const arm: number = measure.upperArm + measure.forearm;
  const step: number = stepped.value * arm;
  if (!fromHanging && line.low.y - context.entry.posture.root.y > measure.shoulderHeight + arm)
    return refuseCrossing(
      "line",
      p.line,
      "the rope is beyond the standing reach",
    );
  // A hand hanging below a level rope lies over it, its palm pressing on the
  // rope's top (an overhand hang); a hooked foot presses on it from above.
  const preparedHold: ReturnType<typeof ropeHoldsOn> = ropeHoldsOn(context, p.rope, p.line);
  if (!preparedHold.success) return withContactWarnings(preparedHold, entry);
  const holds: IOn = preparedHold.value;
  function onRope(s: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      line.low,
      AutoMovieEngineVector3.scale(
        line.axis,
        Math.max(0, Math.min(line.length, s)),
      ),
    );
  }
  function hand(
    side: AutoMovieHumanSide,
    s: number,
  ): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "hand", side },
      target: holds.at(onRope(s), UP),
    };
  }
  function hook(
    side: AutoMovieHumanSide,
    s: number,
  ): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side },
      target: holds.at(onRope(s), UP),
    };
  }
  function ground(side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side },
      target: {
        type: "surface",
        under: toes!.value![side],
      },
    };
  }

  // The stances: take the rope, leave the floor, hook the feet, then hand
  // over hand until the front hand reaches the end.
  // The hand on the side the body travels toward leads: the one whose
  // shoulder lies further along the travel.
  const sign: number = p.along >= 0 ? 1 : -1;
  const here: number = entered === undefined
    ? AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(context.entry.posture.root, line.low),
        line.axis,
      )
    : front({
        left: entered.hands.left.station,
        right: entered.hands.right.station,
      });
  const end: number = here + p.along;
  if (end < 0 || end > line.length)
    return withContactWarnings(refuseCrossing("along", p.along, "the traverse runs past the rope's end"), entry, preparedHold);
  const arms: ReturnType<typeof readRopeEntryPair> | undefined =
    entered === undefined ? readRopeEntryPair(context, "UpperArm") : undefined;
  if (arms?.success === false) return withContactWarnings(arms, entry, preparedHold);
  const toes: ReturnType<typeof readRopeEntryPair> | undefined =
    entered === undefined ? readRopeEntryPair(context, "Toes") : undefined;
  if (toes?.success === false) return withContactWarnings(toes, entry, preparedHold, arms);
  function shoulder(side: AutoMovieHumanSide): number {
    return AutoMovieEngineVector3.dot(arms!.value![side], line.axis);
  }
  const leads: AutoMovieHumanSide =
    entered === undefined && sign * (shoulder("left") - shoulder("right")) > 0
      ? "left"
      : "right";
  // Each hand's place along the rope, passed on from one step to the next.
  const start: Record<AutoMovieHumanSide, number> = {
    left: entered?.hands.left.station ?? here + ((leads === "left" ? 1 : -1) * sign * step) / 2,
    right: entered?.hands.right.station ?? here + ((leads === "right" ? 1 : -1) * sign * step) / 2,
  };
  function rear(place: Record<AutoMovieHumanSide, number>): number {
    return sign > 0
      ? Math.min(place.left, place.right)
      : Math.max(place.left, place.right);
  }
  function front(place: Record<AutoMovieHumanSide, number>): number {
    return sign > 0
      ? Math.max(place.left, place.right)
      : Math.min(place.left, place.right);
  }
  if (monkey && entered === undefined && (Math.min(start.left, start.right) < 0 || Math.max(start.left, start.right) > line.length))
    return withContactWarnings(refuseCrossing("line", p.line, "the opening hand span falls outside the rope"), entry, preparedHold, arms, toes);
  if (monkey && sign * (end - front(start)) <= 1e-6)
    return withContactWarnings(refuseCrossing("along", p.along, "the destination must pass the opening leading hand"), entry, preparedHold, arms, toes);
  function hands(
    place: Record<AutoMovieHumanSide, number>,
  ): IAutoMovieMotionHumanBase.IHold[] {
    return [hand("right", place.right), hand("left", place.left)];
  }
  function feet(
    place: Record<AutoMovieHumanSide, number>,
  ): IAutoMovieMotionHumanBase.IHold[] {
    if (!monkey) return [];
    // Each foot needs its own section of rope. A shared contact point forces
    // the toes together and lets the fit fold the hips up over the rope.
    const half: number = Math.min(measure.footLength, line.length) / 2;
    const s: number = rear(place) - sign * hooked.value * measure.hipHeight;
    const center: number = Math.max(half, Math.min(line.length - half, s));
    return [
      hook("left", center - sign * half),
      hook("right", center + sign * half),
    ];
  }
  const stances: IAutoMovieMotionHumanBase.IHangStance<string>[] = [];
  // A monkey crawl lies under the rope along it, the head toward the travel:
  // a quarter turn away from the travel, then the back to the floor.
  const along: Pick<
    IAutoMovieMotionHumanBase.IHangStance<string>,
    "prefer" | "turn"
  > = {
    prefer: ROPE_TRAVERSE_MONKEY,
    turn: entered !== undefined ? 0 : leads === "left" ? -90 : 90,
  };
  // The body first turns under the rope on the hands alone, still hanging,
  // then swings each foot up over it.
  let grips: IAutoMovieMotionHumanBase.IHold[] = entered === undefined
    ? hands(start)
    : [entered.hands.right.hold, entered.hands.left.hold];
  let trailing: IAutoMovieMotionHumanBase.IHold[] = entered === undefined
    ? feet(start)
    : [entered.feet.left.hold, entered.feet.right.hold];
  const opening: IStationaryHangOpening | undefined = entered === undefined
    ? undefined
    : { holds: [...grips, ...trailing] };
  if (entered === undefined) {
    const left: IAutoMovieMotionHumanBase.IHold = ground("left");
    const right: IAutoMovieMotionHumanBase.IHold = ground("right");
    stances.push(
      { time: "grip", holds: [left, right, ...grips] },
      { time: "leftOff", holds: [right, ...grips] },
      { time: "hang", holds: grips, prefer: ROPE_TRAVERSE_TUCK },
    );
  }
  if (monkey && entered === undefined)
    stances.push(
      { time: "turn", holds: grips, prefer: ROPE_TRAVERSE_TUCK, turn: along.turn! },
      { time: "hookLeft", holds: [...grips, trailing[0]!], ...along },
      { time: "hookRight", holds: [...grips, ...trailing], ...along },
    );
  // Hand over hand: the rear hand passes the front one by a step, until the
  // front hand reaches the end. In a monkey crawl the hooked feet follow the
  // new rear hand after it has moved, one foot after the other, so two hands
  // and a foot or both feet and a hand always bear.
  let place: Record<AutoMovieHumanSide, number> = start;
  while (sign * (end - front(place)) > 1e-6) {
    const passing: AutoMovieHumanSide =
      sign * (place.right - place.left) < 0 ? "right" : "left";
    const to: number = front(place) + sign * step;
    place = {
      ...place,
      [passing]: sign > 0 ? Math.min(end, to) : Math.max(end, to),
    };
    grips = grips.map((hold) => hold.effector.type === "hand" && hold.effector.side === passing
      ? hand(passing, place[passing]) : hold);
    stances.push({
      time: `move${stances.length}`,
      holds: [...grips, ...trailing],
      ...(monkey ? along : { prefer: ROPE_TRAVERSE_TUCK }),
    });
    if (monkey) {
      trailing = feet(place);
      stances.push({
        time: `hook${stances.length}`,
        holds: [...grips, ...trailing],
        ...along,
      });
    }
  }

  // Each stance is reached one beat after the one before; the last at the end.
  const timed: ReturnType<typeof ropeHoldsClock> = ropeHoldsClock(
    context,
    oneFootAtATime(
      stances.map(
        (
          stance: IAutoMovieMotionHumanBase.IHangStance<string>,
        ): IStep => ({
          stance,
          duration: beat.value,
        }),
      ),
    ),
    p.manner,
  );
  if (!timed.success) return withContactWarnings(timed, entry, preparedHold, arms, toes);
  const clock: IClock = timed.value;
  if (monkey) {
    const rest: boolean = reader.restsThrough?.(
      context.offset + clock.phases.end,
    ) ?? (
      reader.prop.motion === undefined &&
      reader.prop.point === undefined &&
      reader.prop.poseAt === undefined &&
      reader.prop.tracks === undefined &&
      reader.prop.articulateSite === undefined &&
      (reader.prop.articulate === undefined || reader.prop.hasArticulations === false)
    );
    if (!rest)
      return withContactWarnings(refuseCrossing("line", p.line, "the crawl needs a stationary rope"), entry, preparedHold, arms, toes, timed);
  }
  const planned: ReturnType<typeof planHumanHang> =
    planHumanHang(context, clock, undefined, monkey ? (opening ?? true) : false);
  const prepared: ReturnType<typeof planHumanHang> = withContactWarnings(planned, entry, preparedHold, arms, toes, timed);
  const motion: IHumanPlan | null = prepared.value;
  if (motion === null) return noHumanMotionValue(prepared);
  const base: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(motion);
  const value: IAutoMovieMotionHumanBase.IPreparedRopeTraverse = {
    phases: clock.phases,
    base: {
      ...base,
      defaults: [...base.defaults, stepped.use, beat.use, hooked.use],
      ...(monkey && prepared.success ? { ends: { kind: "hanging" } } : {}),
    },
  };
  return { ...prepared, value };

  function refuseCrossing(axis: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return ropeCourseRefusal(context, "reach", axis, value, reason, "stage a longer rope or a nearer landing");
  }
}
