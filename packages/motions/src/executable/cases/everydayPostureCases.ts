import { AutoMovieArchetypeKerb } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanStep,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { AutoMovieMotionHumanSeatedTransitions } from "../../everyday/AutoMovieMotionHumanSeatedTransitions";
import { AutoMovieMotionHumanStandingTransitions } from "../../everyday/AutoMovieMotionHumanStandingTransitions";
import { prepareHumanObstacle } from "../../internal/obstacle-clearance/prepareHumanObstacle";
import { requireArchetypeFixture } from "../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayCaseKit } from "./internal/everydayCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { stepOverCaptureVerdicts } from "./internal/stepOverCaptureVerdicts";

/*
 * The everyday posture cases.
 *
 * - `everyday-seat`: sit on a seat at the popliteal height, shift along it and
 *   rise. The hips move by the shift's `by` toward its side within 5 mm.
 * - `everyday-step`: the same 10 cm kerb for every body, with the entry
 *   placed inside that body's measured crossing range.
 * - `everyday-bend` stays refused until the body `bend` action has a public
 *   template (#4862).
 *
 * Every played case also reports the standard everyday verdicts.
 */
export function everydayPostureCases(
  c: everydayCaseKit.IContext,
  wants: (name: string) => boolean,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  if (wants("seat")) seat(c, out);
  if (wants("bend"))
    out.push(
      FamilyCaseKit.refused(
        `everyday-bend${c.suffix}`,
        "The bend action has no public template (#4862).",
      ),
    );
  if (wants("step")) step(c, out);
  return out;
}

/* Sit, shift by 5 cm toward the right and rise. */
function seat(c: everydayCaseKit.IContext, out: IMotionCaptureCase[]): void {
  const { body, man, suffix }: everydayCaseKit.IContext = c;
  const name: string = `everyday-seat${suffix}`;
  const by: number = 0.05;
  const performance: IAutoMovieMotionHumanPerformance.IView | null =
    FamilyCaseKit.attempt(out, name, () =>
      everydayCaseKit.one(
        c,
        AutoMovieMotionHumanChain.subject("a")
          .play({
            name: "sit",
            template: AutoMovieMotionHumanSeatedTransitions.sit,
            params: {
              seat: {
                at: {
                  x: 0,
                  y:
                    body.measure.ankleHeight +
                    body.measure.shank -
                    body.measure.thighRadius,
                  z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
                },
                yaw: 0,
                depth: 0.45,
              },
            },
          })
          .play({
            name: "shift",
            template: AutoMovieMotionHumanSeatedTransitions.shift,
            params: { by, seatOff: 0.16, seatContact: 0.71, seconds: 0.9 },
          })
          .play({
            name: "rise",
            template: AutoMovieMotionHumanSeatedTransitions.rise,
            params: { seatOff: 0.9, standing: 2.15, seconds: 2.5 },
          }),
      ),
    );
  if (performance === null) return;
  const segments = performance.segments("a");
  const shift = segments.find((segment) => segment.name === "shift")!;
  const bones = performance.bones("a");
  const hipsAt = (t: number): number =>
    bones(t)[AutoMovieEngineBoneIndex.hips]!.worldPosition.x;
  const before: number = hipsAt(shift.offset);
  const after: number = hipsAt(shift.end);
  // The performer faces +Z, so the right side is -X.
  const moved: number = before - after;
  out.push({
    name,
    times: FamilyCaseKit.times(
      performance,
      0.2,
      segments.flatMap((segment) => [
        [segment.offset, `${segment.name} start`] satisfies [number, string],
      ]),
    ),
    performers: [everydayCaseKit.figure(performance, "a", man)],
    verdicts: [
      {
        name: "the shift moves the hips by its distance within 5 mm",
        passed: Math.abs(moved - by) <= 0.005,
        detail: `${(moved * 1000).toFixed(1)} mm against ${by * 1000} mm`,
      },
      ...everydayVerdicts.standard(performance, "a", body),
    ],
  });
}

/* Step over a 10 cm kerb ahead with the default lead. */
function step(c: everydayCaseKit.IContext, out: IMotionCaptureCase[]): void {
  const { body, man, suffix }: everydayCaseKit.IContext = c;
  const name: string = `everyday-step${suffix}`;
  const kerb: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "kerb",
    requireArchetypeFixture(AutoMovieArchetypeKerb.create({ kind: "kerb", height: 0.1 })),
    { at: { x: 0, y: 0, z: 0.405 }, yaw: 180, fixed: true },
  );
  const measured = FamilyCaseKit.attempt(out, name, () => {
    let entry: IStepOverCasePlacement | undefined;
    FamilyCaseKit.perform(
      "everyday",
      [{ subject: "a", body }],
      AutoMovieMotionHumanChain.subject("a").play({
        name: "stand",
        params: { hold: 0.1 },
        template: (context) => {
          const measure: ReturnType<typeof AutoMovieMotionHumanStep.measureOver> = AutoMovieMotionHumanStep.measureOver(context, { obstacle: kerb.subject });
          if (!measure.success) return measure;
          const { standOff } = measure.value;
          const room: number = Math.min(AutoMovieEngineFilmTolerance.SITE, (standOff.maximum - standOff.minimum) / 2);
          const distance: number = Math.max(standOff.minimum + room, Math.min(standOff.actual, standOff.maximum - room));
          const at: IAutoMovieVector3 = { x: 0, y: 0, z: standOff.actual - distance };
          const obstacle: ReturnType<typeof prepareHumanObstacle> = prepareHumanObstacle(context, kerb.subject);
          if (!obstacle.success) return obstacle;
          entry = { standOff, at, distance, obstacle: obstacle.value(at) };
          return AutoMovieMotionHumanEveryday.stand(context);
        },
      }).node,
      [kerb],
    );
    if (entry === undefined) throw new Error("The standing probe did not stage its crossing entry");
    return entry;
  });
  if (measured === null) return;
  const { standOff, at, distance, obstacle } = measured;
  const performance: IAutoMovieMotionHumanPerformance.IView | null =
    FamilyCaseKit.attempt(out, name, () =>
      everydayCaseKit.perform(
        [[man, at, 0]],
        AutoMovieMotionHumanChain.subject("a").play({
          name: "stepOver",
          template: AutoMovieMotionHumanStandingTransitions.stepOver,
          params: { obstacle: "kerb" },
        }),
        [kerb],
      ),
    );
  if (performance === null) return;
  const events: [number, string][] = (
    ["leadToeOff", "leadContact", "trailToeOff", "trailContact"] as const
  ).map((event) => [everydayCaseKit.event(performance, "a", 0, event), event]);
  const ordered: boolean = events.every(
    ([time], i) => i === 0 || time > events[i - 1]![0],
  );
  out.push({
    name,
    times: FamilyCaseKit.times(performance, 0.1, events),
    performers: [everydayCaseKit.figure(performance, "a", man)],
    solids: [FamilyCaseKit.solid(performance, kerb, 0x767074)],
    metrics: { standOff: { ...standOff, actual: distance } },
    verdicts: [
      {
        name: "the four crossing events occur in order",
        passed: ordered,
        detail: events
          .map(([time, label]) => `${label} ${time.toFixed(2)} s`)
          .join(", "),
      },
      ...stepOverCaptureVerdicts(performance, "a", obstacle),
      ...everydayVerdicts.standard(performance, "a", body),
    ],
  });
}

/** The reachable stance and authored obstacle of the step-over case. */
interface IStepOverCasePlacement {
  standOff: IAutoMovieMotionHumanStep.IOverMeasure["standOff"];
  at: IAutoMovieVector3;
  distance: number;
  obstacle: ReturnType<NonNullable<ReturnType<typeof prepareHumanObstacle>["value"]>>;
}
