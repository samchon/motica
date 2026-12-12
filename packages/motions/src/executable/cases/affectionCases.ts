import {
  AutoMovieEngineChain,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionHumanTouchForm,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { HUMAN_TOUCH_EFFECTORS } from "../../internal/touch-contact/HUMAN_TOUCH_EFFECTORS";
import { HUMAN_TOUCH_FORM_FORMS } from "../../internal/touch-placement/HUMAN_TOUCH_FORM_FORMS";
import { prepareHumanTouchEffectorPad } from "../../internal/touch-placement/prepareHumanTouchEffectorPad";
import { prepareHumanTouchEffectorPoint } from "../../internal/touch-placement/prepareHumanTouchEffectorPoint";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanTouch } from "../../touch/AutoMovieMotionHumanTouch";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { affectionCasePerformers } from "./internal/affectionCasePerformers";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of affectionate and social touch between two polygon men of the
 * same body: `a` touches, `b` stands.
 *
 * - `affection-pat-head`, `-tap-shoulder`, `-stroke-arm`, `-cup-cheek`,
 *   `-rub-back`: the touch law on a region of `b` (`b` faces `a` 0.55 m away,
 *   or turns its back 0.45 m ahead for the back rub);
 * - `affection-kiss-cheek`, `-kiss-forehead`: the kiss law;
 * - `affection-high-five`: both performers' high fives.
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot
 * for both performers. A touch case adds the issue's acceptance: the effector
 * within 10 mm of the region's surface through the contact window (along the
 * normal for a moving kind, as a point for a still one), a pat or a tap coming
 * down exactly `count` times, and `a`'s forearm never deeper than 10 mm into
 * `b`. A kiss case checks the lips within 10 mm of the region at `contact`; the
 * high five the two palms' skins within 15 mm at `meet`.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* affectionCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const rows: [string, IAutoMovieMotionHumanTouch.IParams, boolean][] = [
      [
        "pat-head",
        {
          target: { kind: "person", subject: "b", region: "crown" },
          kind: "pat",
        },
        true,
      ],
      [
        "tap-shoulder",
        {
          target: { kind: "person", subject: "b", region: "shoulderLeft" },
          kind: "tap",
          effector: "fingertips",
          count: 2,
        },
        true,
      ],
      [
        "stroke-arm",
        {
          target: { kind: "person", subject: "b", region: "upperArmLeft" },
          kind: "stroke",
        },
        true,
      ],
      [
        "cup-cheek",
        {
          target: { kind: "person", subject: "b", region: "cheekLeft" },
          kind: "hold",
        },
        true,
      ],
      [
        "rub-back",
        {
          target: { kind: "person", subject: "b", region: "upperBack" },
          kind: "rub",
        },
        false,
      ],
    ];
    for (const [label, params, facing] of rows) {
      const name: string = `affection-${label}${suffix}`;
      function run(): IAutoMovieMotionHumanPerformance.IView {
        return pair(
          body,
          facing,
          AutoMovieMotionHumanChain.subject("a").play({
            name: "touch",
            template: AutoMovieMotionHumanTouch.touch,
            params,
          }),
          AutoMovieMotionHumanChain.subject("b").play({
            name: "stand",
            template: AutoMovieMotionHumanEveryday.stand,
            params: { hold: 8 },
          }),
        );
      }
      const attempted: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(out, name, run);
      // A refused case is already recorded in its place.
      if (attempted === null) continue;
      const performance: IAutoMovieMotionHumanPerformance.IView = attempted;
      const kind: IAutoMovieMotionHumanTouchForm.Kind = params.kind ?? "pat";
      const effector: IAutoMovieMotionHumanTouchEffector.IEffector =
        HUMAN_TOUCH_EFFECTORS[params.effector ?? "palm"];
      if (params.target.kind !== "person") continue;
      const region: TouchVerdicts.IRegion = {
        subject: "b",
        body,
        region: params.target.region,
      };
      const pad: number = prepareHumanTouchEffectorPad(
        body,
        "right",
      )(effector);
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
      const offAt: ReturnType<typeof TouchVerdicts.prepareOff> =
        TouchVerdicts.prepareOff(
          performance,
          "a",
          body,
          "right",
          effector,
          region,
          pad,
        );
      function off(t: number): number {
        return Math.abs(offAt(t));
      }
      const form: IAutoMovieMotionHumanTouchForm.IForm =
        HUMAN_TOUCH_FORM_FORMS[kind];
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
        ...everydayVerdicts.standard(performance, "b", body),
      ];
      if (form.lift > 0) {
        const downs: number[] = [ready, relax];
        const count: number = params.count ?? 3;
        verdicts.push(
          TouchVerdicts.within(
            "effector on the surface at arrival and leave",
            off,
            downs,
            0.01,
          ),
        );
        const n: number = TouchVerdicts.touches(
          off,
          strokeStart,
          strokeEnd,
          0.01,
        );
        verdicts.push({
          name: `comes down ${count} times`,
          passed: n === count,
          detail: `${n} touches within 10 mm`,
        });
      } else {
        const window: number[] = [];
        for (let t: number = ready; t <= relax + 1e-9; t += 1 / 24)
          window.push(t);
        verdicts.push(
          TouchVerdicts.within(
            "effector on the surface through the contact",
            form.travel > 0
              ? off
              : TouchVerdicts.prepareMiss(
                  performance,
                  "a",
                  body,
                  "right",
                  effector,
                  region,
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
        "right",
        { subject: "b", body },
        0,
        performance.end,
      );
      verdicts.push({
        name: "a's right forearm inside b",
        passed: entered.gap >= -0.01,
        detail: `${(entered.gap * 1000).toFixed(1)} mm at ${entered.time.toFixed(2)} s (limit -10.0 mm)`,
      });
      out.push({
        name,
        times: TouchVerdicts.times(relax + 0.6, 0.1, [
          [ready, "ready"],
          [relax, "relax"],
        ]),
        performers: [
          TouchVerdicts.figure(performance, "a", man),
          TouchVerdicts.figure(performance, "b", man, 0x8090b0),
        ],
        verdicts,
      });
    }

    for (const region of ["cheekLeft", "forehead"] as const) {
      const name: string = `affection-kiss-${region === "cheekLeft" ? "cheek" : "forehead"}${suffix}`;
      const performance: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(
          out,
          name,
          (): IAutoMovieMotionHumanPerformance.IView =>
            pair(
              body,
              true,
              AutoMovieMotionHumanChain.subject("a").play({
                name: "kiss",
                template: AutoMovieMotionHumanTouch.kiss,
                params: { partner: "b", region },
              }),
              AutoMovieMotionHumanChain.subject("b").play({
                name: "stand",
                template: AutoMovieMotionHumanEveryday.stand,
                params: { hold: 6 },
              }),
              0.45,
            ),
        );
      if (performance === null) continue;
      const contact: number = TouchVerdicts.event(performance, "a", "contact");
      const lips = TouchVerdicts.preparePlace(performance, {
        subject: "a",
        body,
        region: "mouth",
      })(contact).point;
      const there = TouchVerdicts.preparePlace(performance, {
        subject: "b",
        body,
        region,
      })(contact).point;
      const miss: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(lips, there),
      );
      out.push({
        name,
        times: TouchVerdicts.times(
          TouchVerdicts.event(performance, "a", "part") + 0.8,
          0.1,
          [[contact, "contact"]],
        ),
        performers: [
          TouchVerdicts.figure(performance, "a", man),
          TouchVerdicts.figure(performance, "b", man, 0x8090b0),
        ],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", body),
          ...everydayVerdicts.standard(performance, "b", body),
          everydayVerdicts.within(
            `lips on b's ${region} at contact`,
            miss,
            0.01,
            "mm",
          ),
        ],
      });
    }

    {
      const name: string = `affection-high-five${suffix}`;
      const attempted: IAutoMovieMotionHumanPerformance.IView | null =
        FamilyCaseKit.attempt(
          out,
          name,
          (): IAutoMovieMotionHumanPerformance.IView =>
            requireCapturePerformance({
              seed: "affection",
              performers: affectionCasePerformers(body, true, 0.7),
              composition: new AutoMovieEngineChain({
                type: "parallel",
                parts: [
                  AutoMovieMotionHumanChain.subject("a").play({
                    name: "highFive",
                    template: AutoMovieMotionHumanTouch.highFive,
                    params: { partner: "b" },
                  }).node,
                  AutoMovieMotionHumanChain.subject("b").play({
                    name: "highFive",
                    template: AutoMovieMotionHumanTouch.highFive,
                    params: { partner: "a" },
                  }).node,
                ],
              }).node,
            }),
        );
      // A refused case is already recorded in its place.
      if (attempted !== null) {
        const performance: IAutoMovieMotionHumanPerformance.IView = attempted;
        const meet: number = TouchVerdicts.event(performance, "a", "meet");
        const palm: IAutoMovieMotionHumanTouchEffector.IEffector = {
          surface: "palm",
          shape: "flat",
        };
        const pad: number = prepareHumanTouchEffectorPad(
          body,
          "right",
        )(palm);
        const pointAt: ReturnType<typeof prepareHumanTouchEffectorPoint> =
          prepareHumanTouchEffectorPoint(body, "right", palm);
        const gap: number = Math.abs(
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(
              pointAt(performance.bones("a")(meet)),
              pointAt(performance.bones("b")(meet)),
            ),
          ) -
            2 * pad,
        );
        out.push({
          name,
          times: TouchVerdicts.times(performance.end, 0.1, [[meet, "meet"]]),
          performers: [
            TouchVerdicts.figure(performance, "a", man),
            TouchVerdicts.figure(performance, "b", man, 0x8090b0),
          ],
          verdicts: [
            ...everydayVerdicts.standard(performance, "a", body),
            ...everydayVerdicts.standard(performance, "b", body),
            everydayVerdicts.within(
              "palms' skins apart at meet",
              gap,
              0.015,
              "mm",
            ),
          ],
        });
      }
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * A performance of `b` standing and `a` acting, side by side in time.
 */
function pair(
  body: IAutoMovieMotionHumanBody,
  facing: boolean,
  a: AutoMovieMotionHumanChain,
  b: AutoMovieMotionHumanChain,
  gap: number = facing ? 0.55 : 0.45,
): IAutoMovieMotionHumanPerformance.IView {
  return requireCapturePerformance({
    seed: "affection",
    performers: affectionCasePerformers(body, facing, gap),
    composition: new AutoMovieEngineChain({
      type: "parallel",
      parts: [b.node, a.node],
    }).node,
  });
}
