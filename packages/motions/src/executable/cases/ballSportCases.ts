import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanCollidersLowest } from "../../internal/collider-placement/bounds/prepareHumanCollidersLowest";
import { prepareHumanTouchEffectorLocal } from "../../internal/touch-placement/prepareHumanTouchEffectorLocal";
import { prepareHumanTouchEffectorPoint } from "../../internal/touch-placement/prepareHumanTouchEffectorPoint";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanCourt } from "../../sport/AutoMovieMotionHumanCourt";
import { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the team ball skills from quiet standing, with an implied
 * ball.
 *
 * Every case reports foot slip at most 5 mm (decision 11's planted-foot bound)
 * and no range-of-motion overshoot. Beyond that:
 *
 * - `team-ball-dribble`: four pushes counted as palm drops, the palm facing
 *   within 30 degrees of straight down at each lowest point;
 * - `team-ball-dig`: the two wrists within 8 cm of each other at `stroke` and the
 *   forearms pointing between 10 and 60 degrees below the horizontal (the
 *   platform);
 * - `team-ball-set`: both wrists above the crown at `stroke`, each palm facing
 *   up, forward and in and its fingers pointing up, back and out, so the
 *   thumbs point toward each other;
 * - `team-ball-throwIn`: both wrists behind the head at `ready` and, at the
 *   instant the hands move fastest, their path rising between 20 and 40 degrees
 *   (about 30 degrees, Linthorne and Everett 2006);
 * - `team-ball-<kind>` for `ready`, `highHandContest` and the five volleyball
 *   strokes: no collider deeper than 10 mm below the floor;
 * - `team-ball-<kind>` for the court releases (`dribbleRelease`, `chestPass`,
 *   `bouncePass`, `setShot`, `handballThrow`), each releasing a held
 *   basketball: no collider deeper than 10 mm below the floor, and the
 *   displayed ball passing within 10 mm of its aim (a pass's partner chest
 *   4 m ahead, a set shot's rim 4.6 m ahead and 3.05 m up, a handball throw's
 *   goal 7 m ahead, a bounce pass's floor spot 2.4 m ahead, met by the ball's
 *   lowest point); a dribble release only leaves the hand;
 * - `team-ball-court-dribble`: `Court.dribble` bouncing the held basketball
 *   four times beside the right hip, with the palm within 30 degrees of
 *   straight down and within 10 mm of its authored place at each push, each
 *   bounce's lowest point within 10 mm of the floor, and the ball's centre
 *   moving at most 10 mm across each catch (the hand takes the rebound where
 *   the flight brings it).
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* ballSportCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  const kinds = [
    "dribble",
    "dig",
    "set",
    "throwIn",
    "ready",
    "highHandContest",
    "volleyballServe",
    "volleyballSpike",
    "volleyballBlock",
    "volleyballReceive",
    "volleyballSet",
    ...COURT,
  ] as const satisfies readonly IAutoMovieMotionHumanBallSport.Kind[];
  for (const id of bodies) {
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    for (const kind of kinds) {
      const name: string = `team-ball-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = requireCapturePerformance({
          seed: "ball",
          performers: [
            {
              subject: "a",
              body,
              at: { x: 0, y: 0, z: 0 },
              yaw: 0,
              proficiency: { type: "level", level: "trained" as const },
            },
          ],
          ...(isCourt(kind) ? { props: [BALL] } : {}),
          composition: AutoMovieMotionHumanChain.subject("a").play({
            name: "ballSport",
            template: AutoMovieMotionHumanSport.ballSport,
            params: paramsOf(kind, body),
          }).node,
        });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const ready: number = TouchVerdicts.event(performance, "a", "ready");
      const stroke: number = TouchVerdicts.event(performance, "a", "stroke");
      const strokeStart: number = TouchVerdicts.event(
        performance,
        "a",
        "strokeStart",
      );
      const strokeEnd: number = TouchVerdicts.event(
        performance,
        "a",
        "strokeEnd",
      );
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      function at(t: number, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
        return bonesOf(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      }
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      switch (kind) {
        case "ready":
        case "highHandContest":
        case "volleyballServe":
        case "volleyballSpike":
        case "volleyballBlock":
        case "volleyballReceive":
        case "volleyballSet":
        case "dribbleRelease":
        case "chestPass":
        case "bouncePass":
        case "setShot":
        case "handballThrow": {
          let deepest: number = Infinity;
          const lowestOf: ReturnType<typeof prepareHumanCollidersLowest> =
            prepareHumanCollidersLowest(body);
          for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 96)
            deepest = Math.min(deepest, lowestOf(bonesOf(t)));
          verdicts.push(
            everydayVerdicts.within(
              "deepest point below the floor",
              Math.max(0, -deepest),
              0.01,
              "mm",
            ),
          );
          const aim: IAutoMovieVector3 | undefined = isCourt(kind)
            ? paramsOf(kind, body).at
            : undefined;
          if (aim !== undefined) {
            const centre: ReturnType<typeof performance.prop> =
              performance.prop(BALL.subject);
            const release: number = stroke;
            let miss: number = Infinity;
            if (kind === "bouncePass") {
              // The ball's lowest point, the first time it reaches the floor.
              let low: number = Infinity;
              let place: IAutoMovieVector3 = centre(release).position;
              for (let t: number = release; t <= performance.end; t += 1 / 480) {
                const y: number = centre(t).position.y - RADIUS;
                if (y > low + 1e-6) break;
                low = y;
                place = centre(t).position;
              }
              miss = Math.hypot(place.x - aim.x, place.z - aim.z, low - aim.y);
            } else
              for (let t: number = release; t <= performance.end; t += 1 / 480)
                miss = Math.min(
                  miss,
                  AutoMovieEngineVector3.distance(centre(t).position, aim),
                );
            verdicts.push(
              everydayVerdicts.within(
                "displayed ball passes its aim",
                miss,
                0.01,
                "mm",
              ),
            );
          }
          break;
        }
        case "dribble": {
          const palm = { surface: "palm", shape: "flat" } as const;
          const lows: number[] = [];
          const pointAt: ReturnType<typeof prepareHumanTouchEffectorPoint> =
            prepareHumanTouchEffectorPoint(body, "right", palm);
          let last: number = Infinity;
          let falling: boolean = false;
          for (
            let t: number = strokeStart;
            t <= strokeEnd + 1e-9;
            t += 1 / 96
          ) {
            const y: number = pointAt(bonesOf(t)).y;
            if (y < last) falling = true;
            else if (falling && y > last) {
              lows.push(t - 1 / 96);
              falling = false;
            }
            last = y;
          }
          verdicts.push({
            name: "four pushes",
            passed: lows.length === 4,
            detail: `${lows.length} palm drops`,
          });
          let worst: number = 0;
          const local: ReturnType<ReturnType<typeof prepareHumanTouchEffectorLocal>>["value"] =
            prepareHumanTouchEffectorLocal(body, "right")(palm).value;
          for (const t of lows) {
            const hand = bonesOf(t)[AutoMovieEngineBoneIndex.rightHand]!;
            const n: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
              hand.worldRotation,
              local.normal,
            );
            worst = Math.max(
              worst,
              (Math.acos(Math.max(-1, Math.min(1, -n.y))) * 180) / Math.PI,
            );
          }
          verdicts.push(
            everydayVerdicts.within(
              "palm off straight down at each push",
              worst,
              30,
              "deg",
            ),
          );
          break;
        }
        case "dig": {
          const apart: number = AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(
              at(stroke, "leftHand"),
              at(stroke, "rightHand"),
            ),
          );
          verdicts.push(
            everydayVerdicts.within(
              "wrists apart at stroke",
              apart,
              0.08,
              "mm",
            ),
          );
          for (const side of ["left", "right"] as const) {
            const d: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
              at(stroke, `${side}Hand`),
              at(stroke, `${side}LowerArm`),
            );
            const below: number =
              (Math.asin(-d.y / AutoMovieEngineVector3.length(d)) * 180) /
              Math.PI;
            verdicts.push({
              name: `${side} forearm 10 to 60 deg below the horizontal`,
              passed: below >= 10 && below <= 60,
              detail: `${below.toFixed(1)} deg`,
            });
          }
          break;
        }
        case "set": {
          const crown: number = TouchVerdicts.preparePlace(performance, {
            subject: "a",
            body,
            region: "crown",
          })(stroke).point.y;
          const palm = { surface: "palm", shape: "flat" } as const;
          for (const side of ["left", "right"] as const) {
            verdicts.push({
              name: `${side} wrist above the crown at stroke`,
              passed: at(stroke, `${side}Hand`).y > crown,
              detail: `${((at(stroke, `${side}Hand`).y - crown) * 1000).toFixed(1)} mm`,
            });
            // The performer faces +Z with +X to the left, so a hand's inward
            // side is toward -X on the left and +X on the right.
            const inward: number = side === "left" ? -1 : 1;
            const bone: AutoMovieHumanoidBone = `${side}Hand`;
            const hand = bonesOf(stroke)[AutoMovieEngineBoneIndex[bone]]!;
            const local: ReturnType<ReturnType<typeof prepareHumanTouchEffectorLocal>>["value"] =
              prepareHumanTouchEffectorLocal(body, side)(palm).value;
            const n: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
              hand.worldRotation,
              local.normal,
            );
            const f: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
              hand.worldRotation,
              local.forward,
            );
            verdicts.push({
              name: `${side} palm faces up, forward and in at stroke`,
              passed: n.y > 0 && n.z > 0 && inward * n.x > 0,
              detail: `(${n.x.toFixed(2)}, ${n.y.toFixed(2)}, ${n.z.toFixed(2)})`,
            });
            verdicts.push({
              name: `${side} fingers point up, back and out at stroke`,
              passed: f.y > 0 && f.z < 0 && inward * f.x < 0,
              detail: `(${f.x.toFixed(2)}, ${f.y.toFixed(2)}, ${f.z.toFixed(2)})`,
            });
          }
          break;
        }
        case "throwIn": {
          for (const side of ["left", "right"] as const)
            verdicts.push({
              name: `${side} wrist behind the head at ready`,
              passed: at(ready, `${side}Hand`).z < at(ready, "head").z,
              detail: `${((at(ready, `${side}Hand`).z - at(ready, "head").z) * 1000).toFixed(1)} mm ahead`,
            });
          let fastest: IBallSportCasesFastest = {
            speed: 0,
            v: { x: 0, y: 0, z: 0 },
          };
          for (
            let t: number = strokeStart;
            t + 1 / 96 <= stroke + 1e-9;
            t += 1 / 96
          ) {
            const v: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
              AutoMovieEngineVector3.subtract(
                at(t + 1 / 96, "rightHand"),
                at(t, "rightHand"),
              ),
              96,
            );
            if (AutoMovieEngineVector3.length(v) > fastest.speed)
              fastest = { speed: AutoMovieEngineVector3.length(v), v };
          }
          const angle: number =
            (Math.atan2(fastest.v.y, Math.hypot(fastest.v.x, fastest.v.z)) *
              180) /
            Math.PI;
          verdicts.push({
            name: "hands' path rising 20 to 40 deg at their fastest",
            passed: angle >= 20 && angle <= 40,
            detail: `${angle.toFixed(1)} deg at ${fastest.speed.toFixed(2)} m/s`,
          });
          break;
        }
      }
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, [
          [ready, "ready"],
          [stroke, "stroke"],
        ]),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts,
      });
    }
    out.push(courtDribbleCase(`team-ball-court-dribble${suffix}`, man, body));
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * `Court.dribble` from quiet standing: four bounces of the held basketball
 * beside the right hip. The contract cites no source for the cadence, the
 * hand's time on the ball, its place or its push, so the case keeps the
 * values of the template's unit test.
 * Parameter name: The case.
 * Parameter man: The figure.
 * Parameter body: The body.
 * Returns: The case, or its refusal.
 */
function courtDribbleCase(
  name: string,
  man: humanPolygonMan.IPolygonMan,
  body: IAutoMovieMotionHumanBody,
): IMotionCaptureCase {
  const params = {
    ball: BALL.subject,
    hand: "right",
    count: 4,
    period: 0.6,
    contact: 0.25,
    palm: { x: -0.25, y: 0.1, z: 0.25 },
    stroke: 0.12,
  } as const satisfies IAutoMovieMotionHumanBallSport.IDribble;
  let performance: IAutoMovieMotionHumanPerformance.IView;

  // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
  try {
    performance = requireCapturePerformance({
      seed: "ball",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" as const },
        },
      ],
      props: [BALL],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "dribble",
        template: AutoMovieMotionHumanCourt.dribble,
        params,
      }).node,
    });
  } catch (error) {
    return FamilyCaseKit.refused(name, error);
  }
  const pushes: number[] = Array.from({ length: params.count }, (_, i) =>
    TouchVerdicts.event(performance, "a", `push${i + 1}`),
  );
  const releases: number[] = Array.from({ length: params.count }, (_, i) =>
    TouchVerdicts.event(performance, "a", `release${i + 1}`),
  );
  const held: number = TouchVerdicts.event(performance, "a", "held");
  // Each later push takes the previous rebound, and `held` takes the last.
  const catches: number[] = [...pushes.slice(1), held];
  const bonesOf: ReturnType<typeof performance.bones> = performance.bones("a");
  const ballAt: ReturnType<typeof performance.prop> = performance.prop(
    BALL.subject,
  );

  // The palm at each push: its facing, and its centre against the authored
  // place, given from the pelvis's rest place over the rig origin along the
  // root frame. That frame is the displayed pose's root, the posture root
  // turned by its yaw, pitch and roll; the hips bone would add the pelvis
  // joint's own turn.
  const poseOf: ReturnType<typeof performance.pose> = performance.pose("a");
  const authored: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    body.rest[AutoMovieEngineBoneIndex.hips]!,
    params.palm,
  );
  const palm = { surface: "palm", shape: "flat" } as const;
  const pointOf: ReturnType<typeof prepareHumanTouchEffectorPoint> =
    prepareHumanTouchEffectorPoint(body, "right", palm);
  const local: ReturnType<ReturnType<typeof prepareHumanTouchEffectorLocal>>["value"] =
    prepareHumanTouchEffectorLocal(body, "right")(palm).value;
  let tilt: number = 0;
  let off: number = 0;
  for (const t of pushes) {
    const bones = bonesOf(t);
    const hand = bones[AutoMovieEngineBoneIndex.rightHand]!;
    const n: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      hand.worldRotation,
      local.normal,
    );
    tilt = Math.max(
      tilt,
      (Math.acos(Math.max(-1, Math.min(1, -n.y))) * 180) / Math.PI,
    );
    const root = poseOf(t).root;
    const place: IAutoMovieVector3 =
      root === null
        ? authored
        : AutoMovieEngineVector3.add(
            root.translation,
            AutoMovieEngineQuaternion.rotateVector(root.rotation, authored),
          );
    off = Math.max(off, AutoMovieEngineVector3.distance(pointOf(bones), place));
  }

  // Each flight's lowest point, sampled every 0.1 ms so a bounce's turn is
  // missed by well under a millimetre.
  let floor: number = 0;
  releases.forEach((release: number, i: number) => {
    let low: number = Infinity;
    for (let t: number = release; t <= catches[i]!; t += 1e-4)
      low = Math.min(low, ballAt(t).position.y - RADIUS);
    floor = Math.max(floor, Math.abs(low));
  });

  // The ball's centre across each catch, 10 microseconds either side.
  let jump: number = 0;
  for (const t of catches)
    jump = Math.max(
      jump,
      AutoMovieEngineVector3.distance(
        ballAt(t - 1e-5).position,
        ballAt(t + 1e-5).position,
      ),
    );
  return {
    name,
    times: TouchVerdicts.times(performance.end, 0.1, [
      [pushes[0]!, "push1"],
      [releases[0]!, "release1"],
      [held, "held"],
    ]),
    performers: [TouchVerdicts.figure(performance, "a", man)],
    verdicts: [
      ...everydayVerdicts.standard(performance, "a", body),
      everydayVerdicts.within(
        "palm off straight down at each push",
        tilt,
        30,
        "deg",
      ),
      everydayVerdicts.within(
        "palm off its authored place at each push",
        off,
        0.01,
        "mm",
      ),
      everydayVerdicts.within(
        "each bounce's lowest point off the floor",
        floor,
        0.01,
        "mm",
      ),
      everydayVerdicts.within("ball moved across each catch", jump, 0.01, "mm"),
    ],
  };
}

/*
 * The record of `IBallSportCasesFastest`'s site.
 */
type IBallSportCasesFastest = { speed: number; v: IAutoMovieVector3 };

/*
 * The court releases, which throw a held basketball.
 */
const COURT = [
  "dribbleRelease",
  "chestPass",
  "bouncePass",
  "setShot",
  "handballThrow",
] as const satisfies readonly IAutoMovieMotionHumanBallSport.Kind[];

function isCourt(
  kind: IAutoMovieMotionHumanBallSport.Kind,
): kind is (typeof COURT)[number] {
  return (COURT as readonly string[]).includes(kind);
}

/*
 * A size 7 basketball, 0.12 m in radius and 0.62 kg, held in the right hand.
 */
const RADIUS: number = 0.12;
const BALL: IAutoMovieMotionHumanProp = {
  subject: "ball",
  frame: {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  },
  points: {},
  held: { subject: "a", side: "right", site: "grip" },
  affordances: [
    {
      id: "grip",
      kind: "handle",
      frame: AutoMovieEngineTransform.identity(),
      extent: null,
      grip: "power",
      aperture: 2 * RADIUS,
    },
  ],
  shapes: [
    {
      id: "ball",
      kind: "sphere",
      material: "rubber",
      transform: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      radius: RADIUS,
    },
  ],
  body: { mass: 0.62, centerOfMass: null, restitution: 0.76 },
};

/*
 * The parameters of a kind: the held ball and the aim of a court release,
 * the gaze of a contest, and nothing else.
 */
function paramsOf(
  kind: IAutoMovieMotionHumanBallSport.Kind,
  body: IAutoMovieMotionHumanBody,
): IAutoMovieMotionHumanBallSport.IParams {
  switch (kind) {
    case "dribbleRelease":
      return { kind, prop: BALL.subject };
    case "chestPass":
      return {
        kind,
        prop: BALL.subject,
        at: { x: 0, y: body.measure.chestHeight, z: 4 },
      };
    case "bouncePass":
      return { kind, prop: BALL.subject, at: { x: 0, y: 0, z: 2.4 } };
    case "setShot":
      return { kind, prop: BALL.subject, at: { x: 0, y: 3.05, z: 4.6 } };
    case "handballThrow":
      return {
        kind,
        prop: BALL.subject,
        at: { x: 0, y: body.measure.chestHeight, z: 7 },
      };
    case "highHandContest":
      return { kind, at: { x: 0, y: body.measure.stature + 0.5, z: 1.5 } };
    case "dribble":
    case "dig":
    case "set":
    case "ready":
    case "throwIn":
    case "volleyballServe":
    case "volleyballSpike":
    case "volleyballBlock":
    case "volleyballReceive":
    case "volleyballSet":
      return { kind };
  }
}
