import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanTemplate,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanGrappling } from "../../grappling/AutoMovieMotionHumanGrappling";
import { HUMAN_TOUCH_EFFECTORS } from "../../internal/touch-contact/HUMAN_TOUCH_EFFECTORS";
import { prepareHumanTouchEffectorPad } from "../../internal/touch-placement/prepareHumanTouchEffectorPad";
import { AutoMovieMotionHumanReaction } from "../../reaction/AutoMovieMotionHumanReaction";
import { AutoMovieMotionHumanMelee } from "../../striking/AutoMovieMotionHumanMelee";
import { AutoMovieMotionHumanStageFight } from "../../striking/AutoMovieMotionHumanStageFight";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { stagePropCueCase } from "./stagePropCueCase";

/*
 * Capture cases of the stage-fight, grappling-hold, reaction and melee rows on
 * the polygon man, one exchange per case, drawn every tenth of a second with
 * the row's `ready` (or its decisive instant) among the stills.
 *
 * Performer `a` stands at the origin facing +Z and performer `b` 0.52 m ahead
 * facing it, the bar-fight scene's spacing; for the headlock `b` stands at
 * `a`'s front facing away, its back a chest's depth ahead (no nearer than a
 * foot's length, so the feet do not overlap). In each exchange `a` plays one
 * row and `b` plays its reaction synced to the row's `ready` (`stagefight-*`
 * and `grapplehold-*`), or stands (`grapplehold-headlock`, `melee-*`);
 * `evade` has `a` alone startle, wince, lean back and dodge. A separate
 * held-marker case synchronizes an independent fall to the prop's accent.
 *
 * Every case reports each performer's foot slip at most 5 mm and no
 * range-of-motion overshoot. A touch row also reports, for the hand that
 * acted, its effector within 10 mm of its place on `b`'s region at `ready`
 * and its forearm no more than 10 mm inside `b` over the whole exchange.
 *
 * The melee rows are drawn bare-handed, a mimed swing: a held club or knife
 * needs a hold entering the case, which the case kit does not stage.
 * Parameter bodies: The sweep bodies, each facing itself; `m-average` when
 * absent.
 * Returns: The cases.
 */
export function* stageFightCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const who: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    for (const exchange of EXCHANGES) {
      const name: string = `${exchange.name}${suffix}`;
      const performance: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, () =>
          pair(
            who.body,
            exchange.behind === true,
            exchange.a("a", exchange.name, "blow"),
            exchange.b === null
              ? STAND("b", "stand")
              : exchange.b("b", "reaction").sync({ of: "blow", event: "ready" }),
          ),
        );
      if (performance === null) continue;
      const ready: number =
        exchange.touch === undefined
          ? decisive(performance)
          : FamilyCaseKit.event(performance, "ready");
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", who.body),
        ...everydayVerdicts.standard(performance, "b", who.body),
      ];
      if (exchange.touch !== undefined)
        verdicts.push(
          ...touched(performance, who.body, exchange.touch, ready),
        );
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.1, [[ready, "ready"]]),
        performers: [
          FamilyCaseKit.figure(performance, who.man, "a"),
          FamilyCaseKit.figure(performance, who.man, "b"),
        ],
        verdicts,
      });
    }

    const name: string = `evade${suffix}`;
    const threat: IAutoMovieVector3 = {
      x: 0,
      y: who.body.measure.stature * 0.93,
      z: 1,
    };
    const head: IAutoMovieMotionTarget = {
      kind: "point",
      frame: "world",
      at: threat,
    };
    const performance: IAutoMovieMotionHumanPerformance.IView | null =
      FamilyCaseKit.attempt(out, name, () =>
        FamilyCaseKit.perform(
          "stage-fight",
          [{ subject: "a", body: who.body }],
          AutoMovieMotionHumanChain.subject("a")
            .play({
              name: "startle",
              template: AutoMovieMotionHumanReaction.startle,
              params: { target: head },
            })
            .play({
              name: "wince",
              template: AutoMovieMotionHumanReaction.wince,
              params: {},
            })
            .play({
              name: "leanBack",
              template: AutoMovieMotionHumanReaction.leanBack,
              params: { target: head },
            })
            .play({
              name: "dodge",
              template: AutoMovieMotionHumanReaction.dodge,
              params: { length: 0.3 },
            }).node,
        ),
      );
    if (performance !== null)
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.1, []),
        performers: [FamilyCaseKit.figure(performance, who.man, "a")],
        targets: [{ at: threat, radius: 0.04, color: 0xd04040 }],
        verdicts: everydayVerdicts.standard(performance, "a", who.body),
      });
    stagePropCueCase(out, who, suffix);
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * Appends one row to a new chain of a subject, named and optionally anchored.
 */
type Row = (
  subject: string,
  name: string,
  anchor?: string,
) => AutoMovieMotionHumanChain;

/*
 * One exchange: `a`'s row, the effector and region a touch row lays on `b`,
 * `b`'s reaction synced to the row's `ready`, or a stand when null, and
 * whether `b` stands with its back to `a`.
 */
interface IExchange {
  name: string;
  a: Row;
  touch?: ITouched;
  b: Row | null;
  behind?: boolean;
}

/*
 * The effector a touch row lays on `b` and the region it lays it on.
 */
interface ITouched {
  effector: keyof typeof HUMAN_TOUCH_EFFECTORS;
  region: AutoMovieHumanoidRegion;
}

/*
 * A row of a template with its parameters, each checked against the other.
 */
function row<P extends object>(
  template: IAutoMovieMotionHumanTemplate<P>,
  params: P,
): Row {
  return (subject, name, anchor) =>
    AutoMovieMotionHumanChain.subject(subject).play({
      name,
      ...(anchor === undefined ? {} : { anchor }),
      template,
      params,
    });
}

/*
 * A person's region as a target.
 */
function on(
  subject: string,
  region: AutoMovieHumanoidRegion,
): IAutoMovieMotionTarget {
  return { kind: "person", subject, region };
}

/*
 * The partner's stand through the exchange.
 */
const STAND: Row = row(AutoMovieMotionHumanEveryday.stand, { hold: 6 });

/*
 * The exchanges, each on its own pair.
 */
const EXCHANGES: readonly IExchange[] = [
  {
    name: "stagefight-slap",
    a: row(AutoMovieMotionHumanStageFight.slap, { target: on("b", "jawLeft") }),
    touch: { effector: "palm", region: "jawLeft" },
    b: row(AutoMovieMotionHumanReaction.slapped, {
      target: on("a", "palmRight"),
    }),
  },
  {
    name: "stagefight-backhand",
    a: row(AutoMovieMotionHumanStageFight.backhand, {
      target: on("b", "jawRight"),
    }),
    touch: { effector: "handBack", region: "jawRight" },
    b: row(AutoMovieMotionHumanReaction.slapped, {
      target: on("a", "palmRight"),
    }),
  },
  {
    name: "stagefight-poke",
    a: row(AutoMovieMotionHumanStageFight.poke, {
      target: on("b", "sternum"),
      count: 2,
    }),
    touch: { effector: "forefinger", region: "sternum" },
    b: row(AutoMovieMotionHumanReaction.pushed, {
      target: on("a", "palmRight"),
    }),
  },
  {
    name: "stagefight-shove",
    a: row(AutoMovieMotionHumanStageFight.shove, {
      target: on("b", "sternum"),
    }),
    touch: { effector: "palm", region: "sternum" },
    b: row(AutoMovieMotionHumanReaction.pushed, {
      target: on("a", "palmRight"),
    }),
  },
  {
    name: "grapplehold-grab",
    a: row(AutoMovieMotionHumanGrappling.grab, {
      target: on("b", "upperArmRight"),
    }),
    touch: { effector: "palm", region: "upperArmRight" },
    b: row(AutoMovieMotionHumanReaction.grabbed, {
      target: on("a", "palmRight"),
    }),
  },
  {
    name: "grapplehold-choke",
    a: row(AutoMovieMotionHumanGrappling.choke, {
      target: on("b", "neckLeft"),
      other: on("b", "neckRight"),
    }),
    touch: { effector: "palm", region: "neckLeft" },
    b: row(AutoMovieMotionHumanReaction.struggle, {
      target: on("a", "forearmLeft"),
      other: on("a", "forearmRight"),
    }),
  },
  {
    name: "grapplehold-hairPull",
    a: row(AutoMovieMotionHumanGrappling.hairPull, {
      target: on("b", "crown"),
    }),
    touch: { effector: "fingertips", region: "crown" },
    b: row(AutoMovieMotionHumanReaction.grabbed, {
      target: on("a", "palmRight"),
    }),
  },
  {
    name: "grapplehold-headlock",
    a: row(AutoMovieMotionHumanGrappling.headlock, { partner: "b" }),
    b: null,
    behind: true,
  },
  {
    name: "melee-clubSwing",
    a: row(AutoMovieMotionHumanMelee.clubSwing, {
      target: on("b", "shoulderLeft"),
    }),
    b: null,
  },
  {
    name: "melee-clubStrike",
    a: row(AutoMovieMotionHumanMelee.clubStrike, {
      target: on("b", "shoulderLeft"),
    }),
    b: null,
  },
];

/*
 * The film second of `a`'s first action's decisive instant, its end when it
 * names none.
 */
function decisive(performance: IAutoMovieMotionHumanPerformance.IView): number {
  const segment = performance.segments("a")[0]!;
  const found = segment.motion.events.find(
    (event) => event.name === segment.motion.decisive,
  );
  return segment.offset + (found?.time ?? segment.motion.end);
}

/*
 * A performance of `a` at the origin and `b` 0.52 m ahead facing it, or with
 * `behind` at `a`'s front facing away.
 */
function pair(
  body: IAutoMovieMotionHumanBody,
  behind: boolean,
  a: AutoMovieMotionHumanChain,
  b: AutoMovieMotionHumanChain,
): IAutoMovieMotionHumanPerformance.IView {
  return FamilyCaseKit.perform(
    "stage-fight",
    [
      { subject: "a", body },
      behind
        ? {
            subject: "b",
            body,
            at: {
              x: 0,
              y: 0,
              z: Math.max(body.measure.chestDepth, body.measure.footLength),
            },
            yaw: 0,
          }
        : { subject: "b", body, at: { x: 0, y: 0, z: 0.52 }, yaw: 180 },
    ],
    { type: "parallel", parts: [a.node, b.node] },
  );
}

/*
 * A touch row's verdicts on the hand that acted, the one nearer its place at
 * `ready`: its effector within
 * 10 mm of its place on `b`'s region at `ready`, and its forearm no more than
 * 10 mm inside `b`.
 */
function touched(
  performance: IAutoMovieMotionHumanPerformance.IView,
  body: IAutoMovieMotionHumanBody,
  touch: ITouched,
  ready: number,
): IMotionCaptureCase.IVerdict[] {
  const effector: IAutoMovieMotionHumanTouchEffector.IEffector =
    HUMAN_TOUCH_EFFECTORS[touch.effector];
  const sides = (["left", "right"] as const).map((side) => {
    const miss = TouchVerdicts.prepareMiss(
      performance,
      "a",
      body,
      side,
      effector,
      { subject: "b", body, region: touch.region },
      prepareHumanTouchEffectorPad(body, side)(effector),
    );
    return { side, miss, at: miss(ready) };
  });
  const acting = sides[0]!.at <= sides[1]!.at ? sides[0]! : sides[1]!;
  const entered = TouchVerdicts.entry(
    performance,
    "a",
    body,
    acting.side,
    { subject: "b", body },
    0,
    performance.end,
  );
  return [
    TouchVerdicts.within(
      `${acting.side} effector on the region at ready`,
      acting.miss,
      [ready],
      0.01,
    ),
    {
      name: `a's ${acting.side} forearm inside b`,
      passed: entered.gap >= -0.01,
      detail: `${(entered.gap * 1000).toFixed(1)} mm at ${entered.time.toFixed(2)} s (limit -10.0 mm)`,
    },
  ];
}
