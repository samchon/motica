import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlaced,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionManner,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanCourt,
} from "../../sport/AutoMovieMotionHumanCourt";
import {
  prepareHumanArmAnglesAngles,
} from "../arm-placement/prepareHumanArmAnglesAngles";
import {
  humanArmPlannedTogether,
} from "../arm-pose-planning/humanArmPlannedTogether";
import { humanPlacedArm } from "../arm-trajectory/humanPlacedArm";
import {
  prepareHumanPlacedShoulders,
} from "../body-placement/prepareHumanPlacedShoulders";
import { ballCourt } from "../court-ball/ballCourt";
import {
  prepareHumanPlacedJoint,
} from "../martial-forms/prepareHumanPlacedJoint";
import {
  composeMotionHumanAction,
} from "../phase-clock/composeMotionHumanAction";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { courtStroke } from "../racket-stroke/courtStroke";
import {
  prepareHumanFramePoint,
} from "../reference-frames/prepareHumanFramePoint";
import { humanBasePlants } from "../stance-preparation/humanBasePlants";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import { prepareHumanPlacedGrid } from "../stretching/prepareHumanPlacedGrid";
import { humanTrunkPoseCrouch } from "../trunk-pose/humanTrunkPoseCrouch";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanTrunkPoseSway } from "../trunk-pose/humanTrunkPoseSway";
import {
  prepareHumanTrunkPosePivot,
} from "../trunk-pose/prepareHumanTrunkPosePivot";
import { ARCH } from "./plan-ball-sport/ARCH";
import { BALL } from "./plan-ball-sport/BALL";
import { BEHIND } from "./plan-ball-sport/BEHIND";
import { BOUNCES } from "./plan-ball-sport/BOUNCES";
import { FLEX } from "./plan-ball-sport/FLEX";
import { HOLD } from "./plan-ball-sport/HOLD";
import { LIFT } from "./plan-ball-sport/LIFT";
import { PLATFORM } from "./plan-ball-sport/PLATFORM";
import { REACH } from "./plan-ball-sport/REACH";
import { READY } from "./plan-ball-sport/READY";
import { RELEASE } from "./plan-ball-sport/RELEASE";
import { SET_HAND } from "./plan-ball-sport/SET_HAND";
import { palmExtent } from "./plan-ball-sport/palmExtent";
import { throwInRelease } from "./throwInRelease";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Team ball skills. The original stationary dribble, volleyball dig and set,
 * and football throw-in retain their implied-ball poses. With a held prop the
 * throw-in releases it through `at` at the specified elevation. Performance
 * reads the actual held frame at release. Basketball dribble release, chest
 * pass, bounce pass and set shot, and the grounded handball throw use
 * `ballCourt`. It publishes the spherical collision shape and keeps one prop
 * through release and flight. A planted basketball contest raises and waves
 * both hands and plants the body: it cannot ride a walk or run, so it follows a
 * run cut by `until` or a stand. The volleyball serve, spike, block, receive
 * and set use `courtStroke`.
 *
 * - Dribble: the knees give a twentieth of the stature (provisional), the palm
 *   faces down at the hand's side ahead of the hip, pushes down a quarter of
 *   the arm and rises again `count` times at 2 bounces a second (provisional).
 * - Dig: in a crouch, both arms reach from the displayed shoulders, nearly
 *   straight, to a platform pointing 40 degrees below the horizontal, the palms
 *   together; the platform lifts 10 degrees at the contact.
 * - Set: in a crouch, both hands stand above the forehead, palms up, forward
 *   and in, the fingers up, back and out and the thumbs toward each other (the
 *   hand frame provisional); at the contact the legs extend and the hands rise
 *   overhead.
 * - Ready: volleyball's ready stance, held `hold` seconds through `strokeEnd`
 *   with no stroke: in the dribble's crouch, each open hand before the waist
 *   in front of its shoulder, the palms facing each other and the forearms
 *   forward; no hand grips.
 * - Throw-in: both feet stay on the ground (the Laws of the Game), both hands are
 *   drawn behind the head while the trunk arches back about the hips, and they
 *   come over the head and forward as the trunk flexes, along a line rising at
 *   30 degrees, the distance-best release angle (Linthorne and Everett 2006),
 *   to where it meets the arms' reach about the flexed shoulders.
 *
 * The original implied skills share a ready position, stroke and return. The
 * court and volleyball families define their own phase durations and use the
 * same action clock and composing primitives.
 */
export function planBallSport(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams>,
): IAutoMovieResult<
  IAutoMovieMotionHumanActionPlan | IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan | IAutoMovieMotionHumanPrepared | null
> {
  const p: IAutoMovieMotionHumanBallSport.IParams = context.params;
  switch (p.kind) {
    case "dribbleRelease":
    case "chestPass":
    case "bouncePass":
    case "setShot":
    case "handballThrow":
      return ballCourt(context, p.kind);
    case "highHandContest":
      return AutoMovieMotionHumanCourt.highHandContest(context);
    case "volleyballServe":
    case "volleyballSpike":
    case "volleyballBlock":
    case "volleyballReceive":
    case "volleyballSet":
      return courtStroke(
        context,
        p.kind,
        p.contactAt === undefined ? {} : { contact: p.contactAt },
      );
    case "dribble":
    case "dig":
    case "set":
    case "ready":
    case "throwIn":
      break;
  }
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const m: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    body.measure;
  const admittedCount: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", p.count ?? 4, {
    kind: "range", minimum: 1, maximum: Number.MAX_SAFE_INTEGER, whole: true, unit: "",
  });
  if (!admittedCount.success) return admittedCount;
  const count: typeof admittedCount.value = admittedCount.value;
  const hold: number = p.hold ?? HOLD;
  const admittedHold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", hold, {
    kind: "range", minimum: 0, maximum: Number.MAX_VALUE, unit: "s",
  });
  if (!admittedHold.success) return admittedHold;
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, p.manner);
  if (!manner.success) return manner;
  const modifiers: IAutoMovieMotionManner.IModifiers = manner.value;
  // The ready stance has no stroke: it is held through `strokeEnd`, as the
  // racket's ready position is.
  const attack: number =
    p.kind === "dribble"
      ? count / BOUNCES
      : p.kind === "throwIn"
        ? 0.35
        : p.kind === "ready"
          ? 0
          : 0.25;
  const phaseResult: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "preparation",
          length: p.kind === "throwIn" ? 0.7 : READY,
          event: false,
        },
        { name: "ready", length: 0, still: true },
        { name: "strokeStart", length: attack },
        { name: "stroke", length: p.kind === "ready" ? 0 : 0.2 },
        {
          name: "strokeEnd",
          length: p.kind === "ready" ? hold : 0.2,
          still: true,
        },
        { name: "relax", length: READY },
      ],
      manner: p.manner,
    });
  if (!phaseResult.success) return phaseResult;
  const phases: IAutoMovieMotionHumanPhases<string> = phaseResult.value;
  const clock: IAutoMovieMotionClock = phases.clock;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const into: (t: number) => number = clock.envelope(
    ["start", "ready"],
    ["relax", "end"],
  );
  // The span the arms are planned over: the reach to the place, the hold and the return.
  const span: IAutoMovieMotionHumanArmPlanned.ISpan = {
    start: clock.time("start"),
    ready: clock.time("ready"),
    relax: clock.time("relax"),
    end: clock.time("end"),
  };
  const stroke: (t: number) => number = clock.ratio("strokeStart", "stroke");
  const strokeLinear: (t: number) => number = clock.linear(
    "strokeStart",
    "strokeEnd",
  );
  const arm: number = m.upperArm + m.forearm;
  function local(
    posture: IAutoMovieMotionHumanPosture,
    v: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return prepareHumanFramePoint({
      origin: { x: 0, y: 0, z: 0 },
      yaw: posture.yaw,
    })(v);
  }
  function rest(
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanArmAngles.IAngles {
    return prepareHumanArmAnglesAngles(side)(context.entry.pose);
  }
  // Each arm's group: the clock is the law's own, lengthened by a slower
  // tempo, so a trajectory too fast for its pace is handed back at once.
  function stretching(): IAutoMovieMotionHumanArmPlanned.ITogether {
    return humanArmPlannedTogether(context.handover, true, context.tempo);
  }
  function crouch(
    depth: number,
    pitch: number,
  ): ReturnType<typeof humanTrunkPoseCrouch> {
    return humanTrunkPoseCrouch({
      body,
      standing: entry,
      clock,
      rise: ["start", "ready"],
      fall: [
        p.kind === "set" ? "strokeStart" : "relax",
        p.kind === "set" ? "stroke" : "end",
      ],
      depth: depth * m.stature * modifiers.extent,
      pitch,
    });
  }
  const lowering: ReturnType<typeof crouch> | undefined = p.kind === "throwIn"
    ? undefined
    : p.kind === "dig"
      ? crouch(0.08, 25)
      : crouch(0.05, p.kind === "set" ? 5 : 15);
  if (lowering?.success === false) return withContactWarnings(lowering, manner, phaseResult);
  const primitives: IAutoMovieMotionHumanPrimitive[] = lowering === undefined ? [] : [lowering.value];

  // A throw-in's real ball: its grips and its launch.
  let thrown: ReturnType<typeof throwInRelease>["value"] = undefined;
  switch (p.kind) {
    case "dribble": {
      const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
        context,
        p.hand,
      );
      const waist = prepareHumanPlacedGrid(body, side, {
        height: "waist",
        lateral: "outside",
        distance: "near",
      });
      const depth: number = 0.25 * arm * modifiers.extent;
      const phase: number = Math.PI * count;
      primitives.push(
        ...humanPlacedArm({
          body,
          side,
          start: 0,
          end: clock.end,
          rest: rest(side),
          weight: into,
          span,
          together: stretching(),
          // The dribbling elbow bends forward, as the court releases bend
          // it (`ballCourt`), so the hand's goal names its bend instead of
          // searching one at every second the ball's flight is swept.
          bend: "forward",
          place: (posture: IAutoMovieMotionHumanPosture, t: number) => {
            const u: number = strokeLinear(t);
            const down: number = depth * Math.sin(phase * u) ** 2;
            const at: IAutoMovieVector3 = waist(posture);
            return {
              point: { ...at, y: at.y - down },
              facing: { x: 0, y: -1, z: 0 },
            };
          },
        }),
      );
      break;
    }
    case "dig": {
      // The palms meet solid to solid on the platform's line: each stands
      // its hand's reach past the palm off that line (`palmExtent`), so the
      // hands touch rather than pass into each other.
      const shoulders = prepareHumanPlacedShoulders(body);
      const reach: number = REACH * arm;
      for (const side of ["left", "right"] as const) {
        const sign: number = side === "left" ? 1 : -1;
        const pad: IAutoMovieVector3 = {
          x: sign * palmExtent(body, side),
          y: 0,
          z: 0,
        };
        const facing: IAutoMovieVector3 = { x: -sign, y: 0, z: 0 };
        primitives.push(
          ...humanPlacedArm({
            body,
            side,
            start: 0,
            end: clock.end,
            rest: rest(side),
            weight: into,
            span,
            together: stretching(),
            place: (
              posture: IAutoMovieMotionHumanPosture,
              t: number,
            ): ReturnType<IAutoMovieMotionHumanPlaced.IArm["place"]> => {
              // The platform: nearly straight arms from the displayed shoulders, lifted at the contact.
              const below: number =
                ((PLATFORM - LIFT * stroke(t)) * Math.PI) / 180;
              const along: IAutoMovieVector3 = local(posture, {
                x: 0,
                y: -Math.sin(below),
                z: Math.cos(below),
              });
              return {
                point: AutoMovieEngineVector3.add(
                  AutoMovieEngineVector3.add(
                    shoulders(posture),
                    AutoMovieEngineVector3.scale(along, reach),
                  ),
                  local(posture, pad),
                ),
                facing: local(posture, facing),
                forward: along,
              };
            },
            bend: "forward",
          }),
        );
      }
      break;
    }
    case "set": {
      for (const side of ["left", "right"] as const) {
        const crown = prepareHumanPlacedGrid(body, side, {
          height: "crown",
          lateral: "inside",
          distance: "close",
        });
        const overhead = prepareHumanPlacedGrid(body, side, {
          height: "overhead",
          lateral: "inside",
          distance: "close",
        });
        // The set's hand frame, mirrored to this side.
        const sign: number = side === "left" ? 1 : -1;
        const facing: IAutoMovieVector3 = {
          ...SET_HAND.facing,
          x: sign * SET_HAND.facing.x,
        };
        const fingers: IAutoMovieVector3 = {
          ...SET_HAND.fingers,
          x: sign * SET_HAND.fingers.x,
        };
        primitives.push(
          ...humanPlacedArm({
            body,
            side,
            start: 0,
            end: clock.end,
            rest: rest(side),
            weight: into,
            span,
            together: stretching(),
            place: (posture: IAutoMovieMotionHumanPosture, t: number) => ({
              point: AutoMovieEngineVector3.prepareLerp(
                crown(posture),
                overhead(posture),
              )(stroke(t)),
              facing: local(posture, facing),
              forward: local(posture, fingers),
            }),
            bend: "raised",
          }),
        );
      }
      break;
    }
    case "ready": {
      // Volleyball's ready stance: the dribble's crouch, and each open hand
      // before the waist in front of its shoulder, the palms facing each
      // other and the forearms forward, apart and gripping nothing. The
      // hands stand at the grid's far distance: at its middle one, the
      // crouch's forward lean brought the abdomen onto the forearms.
      for (const side of ["left", "right"] as const) {
        const waist = prepareHumanPlacedGrid(body, side, {
          height: "waist",
          lateral: "shoulder",
          distance: "far",
        });
        const facing: IAutoMovieVector3 = {
          x: side === "left" ? -1 : 1,
          y: 0,
          z: 0,
        };
        primitives.push(
          ...humanPlacedArm({
            body,
            side,
            start: 0,
            end: clock.end,
            rest: rest(side),
            weight: into,
            span,
            together: stretching(),
            shape: "relaxed",
            place: (posture: IAutoMovieMotionHumanPosture) => ({
              point: waist(posture),
              facing: local(posture, facing),
              forward: local(posture, { x: 0, y: 0, z: 1 }),
            }),
            bend: "forward",
          }),
        );
      }
      break;
    }
    case "throwIn": {
      primitives.push(
        humanTrunkPoseSway({
          body,
          start: 0,
          end: clock.end,
          angles: (t: number) => ({
            pitch: into(t) * (-ARCH + (ARCH + FLEX) * stroke(t)),
            roll: 0,
          }),
        }),
      );
      const heading: IAutoMovieVector3 = local(entry, { x: 0, y: 0, z: 1 });
      const pivot = prepareHumanTrunkPosePivot(body);
      function tilted(pitch: number): IAutoMovieMotionHumanPosture {
        return pivot(entry, { pitch, roll: 0 });
      }
      // Behind the head as the arched trunk carries it, at the head's middle.
      const drawn: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        prepareHumanPlacedJoint(body, "head")(tilted(-ARCH)),
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.scale(heading, -BEHIND * arm),
          {
            x: 0,
            y: m.headRadius,
            z: 0,
          },
        ),
      );
      // The release lies where the line rising at RELEASE from there meets the arms' reach about the flexed shoulders.
      const rise: number = (RELEASE * Math.PI) / 180;
      const line: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.scale(heading, Math.cos(rise)),
        { x: 0, y: Math.sin(rise), z: 0 },
      );
      const from: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        drawn,
        prepareHumanPlacedShoulders(body)(tilted(FLEX)),
      );
      const b: number = AutoMovieEngineVector3.dot(from, line);
      const travel: number =
        -b +
        Math.sqrt(
          Math.max(
            0,
            b * b -
              AutoMovieEngineVector3.dot(from, from) +
              (REACH * arm) ** 2,
          ),
        );
      const released: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        drawn,
        AutoMovieEngineVector3.scale(line, travel),
      );

      const release: ReturnType<typeof throwInRelease> =
        throwInRelease(p, clock, released, RELEASE, context.offset);
      if (!release.success) return phaseResult.warnings === undefined ? release : {
        ...release,
        warnings: [...phaseResult.warnings, ...(release.warnings ?? [])],
      };
      thrown = release.value;
      const delivery = AutoMovieEngineVector3.prepareLerp(drawn, released);
      for (const side of ["left", "right"] as const) {
        const beside: IAutoMovieVector3 = local(entry, {
          x: (side === "left" ? 1 : -1) * BALL,
          y: 0,
          z: 0,
        });
        const facing: IAutoMovieVector3 = local(entry, {
          x: side === "left" ? -1 : 1,
          y: 0,
          z: 0,
        });
        primitives.push(
          ...humanPlacedArm({
            body,
            side,
            start: 0,
            end: clock.end,
            rest: rest(side),
            weight: into,
            span,
            together: stretching(),
            place: (_posture: IAutoMovieMotionHumanPosture, t: number) => ({
              point: AutoMovieEngineVector3.add(
                delivery(stroke(t)),
                beside,
              ),
              facing,
              forward: { x: 0, y: 1, z: 0 },
            }),
            bend: "raised",
          }),
        );
      }
      break;
    }
  }
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: humanBaseStill(clock.end, entry, humanBasePlants()),
    clock,
    primitives,
    contact: "stroke",
  });
  if (!composed.success) return withContactWarnings(composed, manner, phaseResult, lowering);
  const planned: IAutoMovieMotionHumanActionPlan = { ...composed.value, events: phases.events() };
  const value: IAutoMovieMotionHumanActionPlan = thrown === undefined
    ? planned
    : {
        ...planned,
        contacts: [...planned.contacts, ...thrown.contacts],
        launches: [...(planned.launches ?? []), ...thrown.launches],
      };
  return withContactWarnings({ ...composed, value }, manner, phaseResult, lowering);
}
