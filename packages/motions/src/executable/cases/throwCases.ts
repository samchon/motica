import {
  AutoMovieEngineAir,
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionPropLaunch,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanThrowing } from "../../sport/AutoMovieMotionHumanThrowing";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { THROW_CASE_BALL } from "./THROW_CASE_BALL";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { prepareMotionCaseSocket } from "./internal/prepareMotionCaseSocket";

const BALL: IAutoMovieMotionHumanProp = THROW_CASE_BALL;
const RADIUS: number = (BALL.shapes![0] as IAutoMoviePhysicalShapeSphere).radius;

const STYLES: readonly [AutoMovieMotionHumanThrowing.IStyledThrow["style"], number][] = [
  ["overarm", 6],
  ["underarm", 4],
  ["toss", 2.5],
];

/**
 * Capture three planted deliveries and catches on each selected body.
 *
 * The performance drives both people and the same rigid ball from entry to
 * receipt. The seek grid includes the native frames around release and
 * contact. The measured target and receipt come from the displayed prop,
 * and the release-rate estimate comes from the incoming grip samples.
 */
export function* throwCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const who: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
    const suffix: string = bodies.length === 1 ? "" : "-" + id;
    for (const [style, distance] of STYLES) {
      const name: string = "throw-" + style + suffix;
      const capture: IMotionCaptureCase | null = FamilyCaseKit.attempt(
        out,
        name,
        (): IMotionCaptureCase => build(name, who, style, distance),
      );
      if (capture !== null) out.push(capture);
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

function build(
  name: string,
  who: FamilyCaseKit.IBody,
  style: AutoMovieMotionHumanThrowing.IStyledThrow["style"],
  distance: number,
): IMotionCaptureCase {
  const arm: number = who.body.measure.upperArm + who.body.measure.forearm;
  const target: IAutoMovieVector3 = {
    x: 0,
    y: who.body.measure.chestHeight,
    z: distance - 0.67 * arm,
  };
  const delivery: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("a")
    .play({
      name: "throwObject",
      anchor: "delivery",
      template: AutoMovieMotionHumanThrowing.throwBall,
      params: { style, ball: BALL.subject, target, side: "right" },
    });
  const receiver: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("b")
    .play({
      name: "catchObject",
      template: prepareReception,
      params: { target },
      catching: { prop: BALL.subject, hands: ["left", "right"] },
    });
  const performance: IAutoMovieMotionHumanPerformance.IView = FamilyCaseKit.perform(
    name,
    [
      { subject: "a", body: who.body },
      {
        subject: "b",
        body: who.body,
        at: { x: 0, y: 0, z: distance },
        yaw: 180,
      },
    ],
    delivery.with(receiver).node,
    [BALL],
  );

  const flight = performance.flights(BALL.subject)[0]!;
  const release: number = FamilyCaseKit.event(performance, "release", "a");
  const contact: number = FamilyCaseKit.event(performance, "contact", "b");
  const held: number = FamilyCaseKit.event(performance, "held", "b");
  const shown: ReturnType<typeof performance.prop> = performance.prop(
    BALL.subject,
  );
  const centre = (t: number): IAutoMovieVector3 => shown(t).position;
  const palms: readonly ((t: number) => IAutoMovieVector3)[] =
    (["palmLeft", "palmRight"] as const).map((socket) =>
      prepareMotionCaseSocket(who.body, performance, "b", socket),
    );
  function palmGap(t: number): number {
    const at: IAutoMovieVector3 = centre(t);
    return Math.max(...palms.map((palm): number =>
      Math.abs(AutoMovieEngineVector3.distance(palm(t), at) - RADIUS),
    ));
  }

  // Use the three incoming displayed ball positions to estimate the grip's
  // release rate without reading the published launch's velocity.
  const h: number = 1 / 480;
  const point: IAutoMovieVector3 = centre(release);
  const recent: IAutoMovieVector3 = centre(release - h);
  const earlier: IAutoMovieVector3 = centre(release - 2 * h);
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(point, recent),
        3,
      ),
      AutoMovieEngineVector3.subtract(earlier, recent),
    ),
    1 / (2 * h),
  );
  const displayed: ReturnType<typeof AutoMovieEngineAir.prepareProjectile> =
    AutoMovieEngineAir.prepareProjectile({
      origin: point,
      velocity,
      gravity: AutoMovieEngineGravity.DOWN,
    });
  const planned: number = AutoMovieEngineVector3.length(
    flight.published.velocity,
  );
  const shownSpeed: number = AutoMovieEngineVector3.length(velocity);
  let kept: number = palmGap(held);
  for (let t: number = contact; t < held; t += 1 / 48)
    kept = Math.max(kept, palmGap(t));

  const times: IMotionCaptureCase.ITime[] = FamilyCaseKit.times(performance, 0.075, [
    [0, "entry"],
    [release / 2, "wind-up"],
    [release, "release"],
    [(release + contact) / 2, "flight"],
    [contact, "contact"],
    [FamilyCaseKit.event(performance, "secured", "b"), "secured"],
    [held, "held"],
    ...(held < performance.end ? [[performance.end, "end"] as [number, string]] : []),
  ]);
  for (const event of [release, contact]) {
    for (let frame: number = Math.floor(event * 32) - 1; frame <= Math.ceil(event * 32) + 1; ++frame) {
      const time: number = frame / 32;
      if (time >= 0 && time <= performance.end && !times.some((item) => item.time === time))
        times.push({ time, label: frame + "f" });
    }
  }
  times.sort((a, b): number => a.time - b.time);
  return {
    name,
    times,
    performers: [
      FamilyCaseKit.figure(performance, who.man, "a"),
      FamilyCaseKit.figure(performance, who.man, "b"),
    ],
    spheres: [{ id: BALL.subject, radius: RADIUS, color: 0xe88e26, centre }],
    targets: [{ at: target, radius: 0.03, color: 0xd04040 }],
    verdicts: [
      ...everydayVerdicts.standard(performance, "a", who.body),
      ...everydayVerdicts.standard(performance, "b", who.body),
      everydayVerdicts.within(
        "displayed release reaches the target",
        AutoMovieEngineVector3.distance(
          displayed(contact - release).position,
          target,
        ),
        0.01,
        "mm",
      ),
      everydayVerdicts.within(
        "displayed ball reaches the target at contact",
        AutoMovieEngineVector3.distance(centre(contact), target),
        0.01,
        "mm",
      ),
      {
        name: "displayed release speed within 10 % of the plan",
        passed: Math.abs(shownSpeed - planned) <= 0.1 * planned,
        detail: shownSpeed.toFixed(2) + " m/s against " + planned.toFixed(2) + " m/s",
      },
      everydayVerdicts.within(
        "palms on the ball at contact",
        palmGap(contact),
        0.015,
        "mm",
      ),
      everydayVerdicts.within(
        "palms on the ball through held",
        kept,
        0.015,
        "mm",
      ),
    ],
  };
}

interface IReception {
  target: IAutoMovieVector3;
}

function prepareReception(
  context: IAutoMovieMotionHumanActionContext<IReception>,
): ReturnType<typeof AutoMovieMotionHumanThrowing.catchObject> {
  const source = context.action("delivery");
  if (!source.success) return source;
  const launch: IAutoMovieMotionPropLaunch = source.value.motion.launches[0]!;
  const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    context.params.target,
    launch.point,
  );
  const { x, z }: IAutoMovieVector3 = launch.velocity;
  // The fixture's sphere is centred on its origin and its horizontal
  // velocity is constant. Use the instant of crossing the target plane.
  const intercept: number = (delta.x * x + delta.z * z) / (x * x + z * z);
  return AutoMovieMotionHumanThrowing.catchObject({
    ...context,
    params: { partner: "delivery", ball: BALL.subject, intercept },
  });
}
