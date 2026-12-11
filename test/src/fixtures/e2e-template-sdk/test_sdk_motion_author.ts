import assert from "node:assert/strict";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanTemplate,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanStand,
  IAutoMovieMotionTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanLook,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanReach,
} from "@automovie/motions";
import { TestValidator } from "@nestia/e2e";

import { sdkAssertTake } from "./internal/sdkAssertTake";
import { sdkBody } from "./internal/sdkBody";

/**
 * Author and play a custom template and a specialized stand through the
 * public SDK.
 *
 * Scenarios:
 *
 * 1. The `pressBell` template adds a head look to the public authoring example.
 *    The bell lies 0.45 m ahead and 0.15 m right of a performer turned 30
 *    degrees, 1.25 m up. Play `quiet` (the shipped stand with zero sway),
 *    `pressBell`, and `quiet` under their own names. The decisive event is
 *    `press`, when the displayed right index fingertip is within 4 cm of the bell.
 * 2. Every pose read at 30 fps is the same in forward, reverse and shuffled
 *    order, the shipped verdict report is clean, and the real-time ratio is
 *    printed.
 * 3. Playing `quiet` twice with the same anchor yields a typed anchor refusal.
 * 4. A 5 s `pressBell` hold violates the authored 0.05 to 2 s range.
 *    Its template reports kind `parameter` on axis
 *    `hold`, the value, the accepted range and the fix, located on performer
 *    `a`'s first `pressBell`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the custom template, world target, played event, and independently refused inputs.
 * @evidence contracts/development/testing.md#behavioral-verification Package entry points alone prepare the template, place its explicit playings, and read the displayed fingertip and typed refusals.
 * @evidence contracts/development/testing.md#independent-expectations The bell's world position comes from the prescribed stance and offset and the displayed fingertip must be within 4 cm of it. The hold bound and unique-anchor rule set the refusal expectations.
 */
export function test_sdk_motion_author(): void {
  function pressBell(
    context: IAutoMovieMotionHumanActionContext<IPressBell>,
  ): ReturnType<IAutoMovieMotionHumanTemplate<IPressBell>> {
    const hold: number = context.params.hold ?? 0.3;
    if (hold < 0.05 || hold > 2)
      return {
        success: false,
        value: null,
        errors: [{
          domain: "motion",
          kind: "parameter",
          severity: "error",
          path: "hold",
          performer: "",
          act: "",
          instance: 0,
          axis: "hold",
          value: hold,
          feasible: { kind: "range", minimum: 0.05, maximum: 2, unit: "s" },
          expected: "0.05 to 2 s",
          reason: "The bell press must stay within its authored hold interval.",
          fix: "Set the hold to 0.05 to 2 s.",
        }],
      };
    const focus: ReturnType<typeof AutoMovieMotionHumanFrame.ofResult> =
      AutoMovieMotionHumanFrame.ofResult(context, {
        target: context.params.bell,
        facing: "entry",
      });
    if (!focus.success) return focus;
    const target: IAutoMovieMotionFrameTarget = focus.value;
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"reach" | "press" | "release">> =
      AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          {
            name: "reach",
            length: { type: "transport", reach: 0.5 },
            event: false,
          },
          { name: "press", length: hold, still: true },
          { name: "release", length: { type: "transport", reach: 0.5 } },
        ],
      });
    const warnings: IAutoMovieMotionError[] = [
      ...(focus.warnings ?? []),
      ...(clock.warnings ?? []),
    ];
    if (!clock.success) return { ...clock, warnings };
    const phases: typeof clock.value = clock.value;
    const gaze: ReturnType<typeof AutoMovieMotionHumanLook.at> = AutoMovieMotionHumanLook.at(context, {
      phases,
      start: "start",
      end: "end",
      target,
      recruit: "head",
    });
    const plan: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [
        AutoMovieMotionHumanReach.arm(context, {
          phases,
          side: "right",
          shape: "point",
          stages: [
            {
              type: "goal",
              goal: {
                effector: { type: "hand", side: "right", surface: "indexTip" },
                target,
                // Turn the fingertip's +Y into the bell and the palm down.
                offset: {
                  position: { x: 0, y: 0, z: 0 },
                  rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
                    x: 1,
                    y: 0,
                    z: 0,
                  })(90),
                },
              },
              start: "press",
              end: "release",
            },
          ],
          start: "start",
          back: "end",
        }),
        gaze,
      ],
      decisive: "press",
    });
    return warnings.length === 0 ? plan : { ...plan, warnings: [...warnings, ...(plan.warnings ?? [])] };
  }

  function quiet(
    context: IAutoMovieMotionHumanActionContext<
      Omit<IAutoMovieMotionHumanStand.IParams, "sway">
    >,
  ): ReturnType<typeof AutoMovieMotionHumanEveryday.stand> {
    return AutoMovieMotionHumanEveryday.stand({
      ...context,
      params: { ...context.params, sway: 0 },
    });
  }

  // The performer stands at (0.4, 0, 0.2) turned 30 degrees about +Y; the
  // bell is 0.45 m ahead and 0.15 m to its right (-X), 1.25 m up.
  const yaw: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 0,
    y: 1,
    z: 0,
  })(30);
  const bell: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    { x: 0.4, y: 1.25, z: 0.2 },
    AutoMovieEngineQuaternion.rotateVector(yaw, { x: -0.15, y: 0, z: 0.45 }),
  );
  const target: IAutoMovieMotionTarget = {
    kind: "point",
    frame: "world",
    at: bell,
  };

  const body: IAutoMovieMotionHumanBody = sdkBody("a");
  function input(
    press: IPressBell = { bell: target },
    after: string = "after",
  ): IAutoMovieMotionHumanPerformance.IInput {
    return {
      seed: "sdk-author",
      performers: [
        {
          subject: "a",
          body,
          at: { x: 0.4, y: 0, z: 0.2 },
          yaw: 30,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("a")
        .play({
          name: "quiet",
          template: quiet,
          params: { hold: 0.6 },
          anchor: "settle",
        })
        .play({
          name: "pressBell",
          template: pressBell,
          params: press,
          anchor: "ring",
        })
        .play({
          name: "quiet",
          template: quiet,
          params: { hold: 0.4 },
          anchor: after,
        }).node,
    };
  }

  const started: number = performance.now();
  const played: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
    AutoMovieMotionHumanPerformance.prepare(input());
  assert.ok(played.success, JSON.stringify(played.success ? [] : played.errors));
  const take: AutoMovieMotionHumanPerformance = played.value;
  const prepared: number = performance.now() - started;

  const segments: readonly IAutoMovieMotionHumanSegment[] = take.segments("a");
  TestValidator.equals(
    "the specialized stand and authored template play under their own names",
    segments.map(
      (segment: IAutoMovieMotionHumanSegment): string => segment.name,
    ),
    ["quiet", "pressBell", "quiet"],
  );
  TestValidator.equals(
    "the authored plan's decisive instant is the press",
    segments[1]?.motion.decisive,
    "press",
  );
  const pressed: ReturnType<typeof take.time> = take.time({ of: "ring", event: "press" });
  assert.ok(pressed.success, JSON.stringify(pressed.success ? [] : pressed.errors));
  const press: number = pressed.value;
  const fingertip: IAutoMovieVector3 = AutoMovieMotionHumanHandFrame.prepareAt(
    take,
    "a",
    "right",
    "indexTip",
  )(press).point;
  const gap: number = AutoMovieEngineVector3.distance(fingertip, bell);
  TestValidator.predicate(
    `the displayed right index fingertip is within 4 cm of the bell at the press: ${(gap * 100).toFixed(1)} cm`,
    gap < 0.04,
  );
  sdkAssertTake("an authored template and a specialized stand", take, prepared);

  const repeated: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> = AutoMovieMotionHumanPerformance.prepare(
    input({ bell: target }, "settle"),
  );
  const collision: IAutoMovieMotionError | undefined = repeated.success ? undefined : repeated.errors[0];
  TestValidator.predicate(
    "a repeated playing anchor is refused",
    collision !== undefined &&
      collision.kind === "parameter" &&
      collision.axis === "anchor" &&
      collision.value === "settle",
  );

  const outside: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> = AutoMovieMotionHumanPerformance.prepare(
    input({ bell: target, hold: 5 }),
  );
  const bounded: IAutoMovieMotionError | undefined = outside.success ? undefined : outside.errors[0];
  TestValidator.predicate(
    "an authored law refuses its parameter as a shipped one does",
    bounded !== undefined &&
      bounded.kind === "parameter" &&
      bounded.axis === "hold" &&
      bounded.value === 5 &&
      bounded.feasible?.kind === "range" &&
      bounded.feasible.minimum === 0.05 &&
      bounded.feasible.maximum === 2 &&
      bounded.performer === "a" &&
      bounded.act === "pressBell" &&
      bounded.instance === 1 &&
      bounded.fix.includes("hold"),
  );
  TestValidator.equals(
    "the refused press does not add a motion before the subsequent stand",
    outside.value.segments("a").map(({ name }: IAutoMovieMotionHumanSegment): string => name),
    ["quiet", "quiet"],
  );
}

/** The bell-press law's parameters. */
interface IPressBell {
  /** What the right index fingertip presses. */
  bell: IAutoMovieMotionTarget;

  /** How long the fingertip stays on the bell, seconds; 0.3 when absent. */
  hold?: number;
}
