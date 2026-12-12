import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineChain,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSelfAction,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionHumanTouchForm,
  IAutoMovieMotionTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanExpression } from "../../everyday/AutoMovieMotionHumanExpression";
import { prepareFrame as humanHandPrepareFrame } from "../../internal/hand-placement/human-hand/prepareFrame";
import { ROLL_BONES } from "../../internal/human-expression/ROLL_BONES";
import { HUMAN_TOUCH_EFFECTORS } from "../../internal/touch-contact/HUMAN_TOUCH_EFFECTORS";
import { HUMAN_TOUCH_FORM_FORMS } from "../../internal/touch-placement/HUMAN_TOUCH_FORM_FORMS";
import { prepareHumanTouchEffectorPad } from "../../internal/touch-placement/prepareHumanTouchEffectorPad";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the self-directed body actions on one polygon man standing
 * from quiet standing.
 *
 * - Touch rows of the `touch` law on the performer's own regions: a belly pat, a
 *   nape rub, a scratch of the left forearm, a self hug (hands on the opposite
 *   upper arms), both hands over the ears, a hand on the heart, a slap of the
 *   thigh, a facepalm and a brow wiped with the back of the hand.
 * - The `selfAction` rolls: a neck roll and a shoulder roll of two orbits
 *   each, each orbiting joint back on its entry angle within 1 degree.
 * - The `selfAction` raises: the stretch's hands above the head with the
 *   fingers up within 45 degrees, victory's fists above the head and outside the
 *   shoulders, both at the hold's middle, and the fist pump's fist within a
 *   hand length of the eyes' height as its three pumps end.
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot. A
 * touch row adds the issue's acceptance for each hand, a one-hand row's being
 * the hand nearer its region as the stroke starts: the effector within 10
 * mm of its region's surface through the contact window (along the normal for a
 * moving kind, as a point for a still one), a pat coming down exactly `count`
 * times, and the forearm never deeper than 10 mm into the rest of the body. A
 * roll adds one `rollPeak` event per orbit and its orbiting joints back at
 * their entry angles, within 1 degree, at `strokeEnd`.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* selfCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  function self(region: AutoMovieHumanoidRegion) {
    return { kind: "self", region } as const;
  }
  // Each row's acting hand, by the touch's documented rule where the row names
  // none: the other hand for a region on one arm, the region's side off the
  // midline, and the dominant hand, right by default, on it (Bryden, Pryde and
  // Roy 2000). A row whose act fixes the hand names it. A two-hand row's other
  // hand is the opposite one.
  const rows: [string, IAutoMovieMotionHumanTouch.IParams, AutoMovieHumanSide][] = [
    ["pat-belly", { target: self("abdomen"), kind: "pat" }, "right"],
    ["rub-nape", { target: self("nape"), kind: "rub" }, "right"],
    [
      "scratch-forearm",
      {
        target: self("forearmLeft"),
        kind: "scratch",
        effector: "fingertips",
        count: 4,
      },
      "right",
    ],
    [
      "hug-self",
      {
        hand: "right",
        target: self("upperArmLeft"),
        other: self("upperArmRight"),
        kind: "squeeze",
        rests: [
          { hand: "first", part: "lowerArm", on: "leftLowerArm" },
          { hand: "first", part: "lowerArm", on: "chest" },
          { hand: "first", part: "upperArm", on: "chest" },
          { hand: "other", part: "lowerArm", on: "rightLowerArm" },
          { hand: "other", part: "lowerArm", on: "chest" },
          { hand: "other", part: "upperArm", on: "chest" },
        ],
      },
      "right",
    ],
    [
      "cover-ears",
      { target: self("earRight"), other: self("earLeft"), kind: "press" },
      "right",
    ],
    [
      "hand-on-heart",
      { hand: "right", target: self("chestLeft"), kind: "press" },
      "right",
    ],
    [
      "slap-thigh",
      { target: self("thighFrontRight"), kind: "pat", count: 1 },
      "right",
    ],
    ["facepalm", { target: self("forehead"), kind: "hold" }, "right"],
    [
      "wipe-brow",
      {
        target: self("forehead"),
        kind: "rub",
        effector: "handBack",
        count: 1,
        tangent: "across",
      },
      "right",
    ],
  ];
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    for (const [label, params, acting] of rows) {
      const name: string = `self-${label}${suffix}`;
      const attempted: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, () =>
          perform(
            body,
            AutoMovieMotionHumanChain.subject("a").play({
              name: "touch",
              template: AutoMovieMotionHumanTouch.touch,
              params,
            }),
          ),
        );
      // A refused case is already recorded in its place.
      if (attempted === null) continue;
      const performance: IAutoMovieMotionHumanPerformance.IView = attempted;
      const kind: IAutoMovieMotionHumanTouchForm.Kind = params.kind ?? "pat";
      const form: IAutoMovieMotionHumanTouchForm.IForm =
        HUMAN_TOUCH_FORM_FORMS[kind];
      const effector: IAutoMovieMotionHumanTouchEffector.IEffector =
        HUMAN_TOUCH_EFFECTORS[params.effector ?? "palm"];
      const ready: number = TouchVerdicts.event(performance, "a", "ready");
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
      const relax: number = TouchVerdicts.event(performance, "a", "relax");
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      const target: IAutoMovieMotionTarget = params.target;
      const other: IAutoMovieMotionTarget | undefined = params.other;
      if (target.kind !== "self") continue;
      const hands: [AutoMovieHumanSide, AutoMovieHumanoidRegion][] = [
        [acting, target.region],
        ...(other?.kind === "self"
          ? [
              [acting === "right" ? "left" : "right", other.region] satisfies [
                AutoMovieHumanSide,
                AutoMovieHumanoidRegion,
              ],
            ]
          : []),
      ];
      for (const [side, region] of hands) {
        const pad: number = prepareHumanTouchEffectorPad(body, side)(effector);
        const at: TouchVerdicts.IRegion = { subject: "a", body, region };
        const offAt: ReturnType<typeof TouchVerdicts.prepareOff> =
          TouchVerdicts.prepareOff(
            performance,
            "a",
            body,
            side,
            effector,
            at,
            pad,
          );
        function off(t: number): number {
          return Math.abs(offAt(t));
        }
        if (form.lift > 0) {
          verdicts.push(
            TouchVerdicts.within(
              `${side} effector on the ${region} at arrival and leave`,
              off,
              [ready, relax],
              0.01,
            ),
          );
          const count: number = params.count ?? 3;
          const n: number = TouchVerdicts.touches(
            offAt,
            strokeStart,
            strokeEnd,
            0.01,
          );
          verdicts.push({
            name: `${side} hand comes down ${count} times`,
            passed: n === count,
            detail: `${n} touches within 10 mm`,
          });
        } else {
          const window: number[] = [];
          for (let t: number = ready; t <= relax + 1e-9; t += 1 / 24)
            window.push(t);
          verdicts.push(
            TouchVerdicts.within(
              `${side} effector on the ${region} through the contact`,
              form.travel > 0
                ? off
                : TouchVerdicts.prepareMiss(
                    performance,
                    "a",
                    body,
                    side,
                    effector,
                    at,
                    pad,
                  ),
              window,
              0.01,
            ),
          );
        }
        const entered = TouchVerdicts.entry(
          performance,
          "a",
          body,
          side,
          { subject: "a", body },
          0,
          performance.end,
        );
        verdicts.push({
          name: `${side} forearm inside the body`,
          passed: entered.gap >= -0.01,
          detail: `${(entered.gap * 1000).toFixed(1)} mm at ${entered.time.toFixed(2)} s (limit -10.0 mm)`,
        });
      }
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, [
          [ready, "ready"],
          [relax, "relax"],
        ]),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts,
      });
    }

    for (const kind of ["neckRoll", "shoulderRoll"] as const) {
      const name: string = `self-${kind}${suffix}`;
      const count: number = 2;
      const performance: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, () =>
          perform(
            body,
            AutoMovieMotionHumanChain.subject("a").play({
              name: "selfAction",
              template: AutoMovieMotionHumanExpression.selfAction,
              params: { kind, count },
            }),
          ),
        );
      // A refused case is already recorded in its place.
      if (performance === null) continue;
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
      const peaks: number = performance
        .segments("a")
        .flatMap((segment) => segment.motion.events)
        .filter((event) => /^rollPeak\d+$/.test(event.name)).length;
      // The roll returns each orbiting joint to the posture it entered with.
      const returned: number = Math.max(
        ...ROLL_BONES[kind].flatMap((bone) =>
          ([0, 1] as const).map((axis) =>
            Math.abs(
              FamilyCaseKit.angle(performance, "a", strokeEnd, bone, axis) -
                FamilyCaseKit.angle(performance, "a", strokeStart, bone, axis),
            ),
          ),
        ),
      );
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, [
          [strokeStart, "strokeStart"],
          [strokeEnd, "strokeEnd"],
        ]),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", body),
          {
            name: `rolls ${count} orbits`,
            passed: peaks === count,
            detail: `${peaks} rollPeak events`,
          },
          {
            name: "orbiting joints return to the entry posture within 1 degree",
            passed: returned <= 1,
            detail: `${returned.toFixed(2)} deg`,
          },
        ],
      });
    }
    for (const kind of [
      "stretch",
      "victory",
      "fistPump",
    ] as const satisfies IAutoMovieMotionHumanSelfAction.Kind[]) {
      const name: string = `self-${kind}${suffix}`;
      const count: number = kind === "fistPump" ? 3 : 1;
      const performance: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, () =>
          perform(
            body,
            AutoMovieMotionHumanChain.subject("a").play({
              name: "selfAction",
              template: AutoMovieMotionHumanExpression.selfAction,
              params: { kind },
            }),
          ),
        );
      // A refused case is already recorded in its place.
      if (performance === null) continue;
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
      const held: number = kind === "fistPump"
        ? strokeEnd
        : (strokeStart + strokeEnd) / 2;
      const bones = performance.bones("a")(held);
      const raised: readonly AutoMovieHumanSide[] =
        kind === "fistPump" ? ["right"] : ["left", "right"];
      const crown = body.surfaces.regions.crown;
      const top: number =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
          crown,
        )(bones[AutoMovieEngineBoneIndex[crown.bone]]!).point.y;
      const verdicts: IMotionCaptureCase["verdicts"] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      for (const side of raised) {
        const hand: IAutoMovieVector3 =
          bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!.worldPosition;
        const shoulder: IAutoMovieVector3 =
          bones[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition;
        if (kind === "fistPump") {
          // The fist stands at the eyes' height, a forearm ahead.
          const eye: number = body.measure.eyeHeight;
          const fist: number = humanHandPrepareFrame(body, side, "fist", "fist")(
            bones,
          ).point.y;
          verdicts.push({
            name: `${side} fist within a hand length of the eyes' height`,
            passed: Math.abs(fist - eye) <= body.measure.hand,
            detail: `${((fist - eye) * 1000).toFixed(1)} mm`,
          });
          continue;
        }
        verdicts.push({
          name: `${side} hand above the head`,
          passed: hand.y > top,
          detail: `${((hand.y - top) * 1000).toFixed(1)} mm above`,
        });
        if (kind === "stretch") {
          const up: number = humanHandPrepareFrame(body, side, "palm", "flat")(
            bones,
          ).forward.y;
          verdicts.push({
            name: `${side} fingers point up within 45 deg`,
            passed: up >= Math.SQRT1_2,
            detail: `${((Math.acos(Math.min(1, up)) * 180) / Math.PI).toFixed(1)} deg`,
          });
        } else
          verdicts.push({
            name: `${side} fist outside its shoulder`,
            passed: Math.abs(hand.x) > Math.abs(shoulder.x),
            detail: `${((Math.abs(hand.x) - Math.abs(shoulder.x)) * 1000).toFixed(1)} mm`,
          });
      }
      if (kind === "fistPump") {
        const pumps: number = performance
          .segments("a")
          .flatMap((segment) => segment.motion.events)
          .filter((event) => /^pump\d+$/.test(event.name)).length;
        verdicts.push({
          name: `pumps ${count} times`,
          passed: pumps === count,
          detail: `${pumps} pump events`,
        });
      }
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, [
          [strokeStart, "strokeStart"],
          [strokeEnd, "strokeEnd"],
        ]),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts,
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * A performance of one polygon man standing at the origin heading +Z.
 */
function perform(
  body: IAutoMovieMotionHumanBody,
  chain: AutoMovieMotionHumanChain,
): IAutoMovieMotionHumanPerformance.IView {
  return requireCapturePerformance({
    seed: "self",
    performers: [
      {
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" as const },
      },
    ],
    composition: new AutoMovieEngineChain(chain.node).node,
  });
}
