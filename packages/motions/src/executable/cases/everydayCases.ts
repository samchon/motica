import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanRest,
  IAutoMovieMotionTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { HUMAN_GAPS } from "../../internal/approach-placement/HUMAN_GAPS";
import { rest } from "../../internal/rest-placement/rest";
import { AutoMovieMotionHumanGait } from "../../locomotion/AutoMovieMotionHumanGait";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayActionCases } from "./everydayActionCases";
import { everydayBraceCase } from "./everydayBraceCase";
import { everydayGestureCases } from "./everydayGestureCases";
import { everydayPostureCases } from "./everydayPostureCases";
import { everydayTypeCases } from "./everydayTypeCases";
import { everydayCaseKit } from "./internal/everydayCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the everyday laws on the polygon man, each with the numeric
 * verdicts its family's acceptance names, so a sheet is read together with the
 * measured contacts it shows.
 *
 * A case with a prepared template reports foot slip in its plant windows
 * (at most 5 mm) and the largest range-of-motion overshoot (none).
 *
 * - `everyday-approach`: a tall man walks up to a small woman and stops at a
 *   personal gap; the sternum gap within 0.02 m and the facing within 5
 *   degrees.
 * - `everyday-look`: looks at a point 50 degrees to the left and up and at the
 *   floor ahead; each eye within 2 degrees of its target once settled.
 * - `everyday-gesture-<kind>`: each gesture at rest, mid-preparation, the
 *   stroke's start, middle and end, mid-retraction and the end; each elbow
 *   slower than 2.5 m/s while the arm is carried to and from the stroke,
 *   pointing within 2 degrees of the eye-to-target line, self-touch within 15
 *   mm of its region, claps meeting within 10 mm, and each gesture's own goal
 *   (`everydayGestureVerdicts`).
 * - `everyday-rest`: each rest place held, shown at the end of its hold; each
 *   hand's place is the law's own goal, checked by its tests.
 * - `everyday-seat`: sitting on a box at the popliteal height, shifting and
 *   rising; the seated body's lowest bearing point (the seat socket or the
 *   thighs' undersides) within 15 mm of the seat surface at contact and seated,
 *   the thighs not inside the seat beyond 10 mm, and the extrapolated centre of
 *   mass inside the feet's base at seat-off.
 * - `everyday-bend`: a stoop to a point above mid-shank (the `auto` rule's stoop
 *   range; a straight-legged reach to the floor needs more hamstring length
 *   than most adults have), a semi-squat to a point a fifth of the shank above
 *   the ankle (a low object; with the hips kept at 0.75 of their height the
 *   smallest body's balanced reach ends above the floor, where `auto` squats
 *   instead) and a squat to a floor point; the palm within 15 mm of it and the
 *   extrapolated centre of mass over the feet at the deepest.
 * - `everyday-brace`: bracing for a push from ahead; the centre of mass's margin
 *   to the base's edge along the push higher at `set` than at the start, and
 *   laterally not lower (Massion 1992; Hof et al. 2005).
 * - `everyday-type-seated` and `everyday-type-standing`: typing "hello world"
 *   seated at a desk and standing at a standing desk, each keyboard at the
 *   elbows' height a forearm ahead of the shoulders; the index fingertip on
 *   each key's pressed centre within 10 mm and the key dip 2 to 4 mm.
 * - `everyday-step`: stepping over a 0.3 m box, at tenths of the crossing; every
 *   sole point at least 5 cm above the box while over it.
 * Parameter family: One family or every family when absent.
 * Parameter bodies: The sweep bodies to run each case on; `m-average` when absent.
 * Returns: The cases.
 */
export function* everydayCases(
  family?: EverydayCasesFamily,
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  function wants(name: string): boolean {
    return family === undefined || family === name;
  }
  const out: IMotionCaptureCase[] = [];
  const within = everydayVerdicts.within;
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const c: everydayCaseKit.IContext = { id, man, body, suffix };
    function one(
      chain: AutoMovieMotionHumanChain,
    ): IAutoMovieMotionHumanPerformance.IView {
      return everydayCaseKit.one(c, chain);
    }

    if (wants("approach")) {
      const name: string = `everyday-approach${suffix}`;
      const approach: IMotionCaptureCase | null = FamilyCaseKit.attempt(
        out,
        name,
        (): IMotionCaptureCase => {
          const partner: humanPolygonMan.IPolygonMan = MotionBodies.population(
            id === "f-small" ? "m-tall" : "f-small",
          );
          const performance: IAutoMovieMotionHumanPerformance.IView = perform(
            [
              [man, { x: 0, y: 0, z: 0 }, 0],
              [partner, { x: 0.4, y: 0, z: 3.2 }, 180],
            ],
            AutoMovieMotionHumanChain.subject("a")
              .play({
                name: "approach",
                template: AutoMovieMotionHumanGait.approach,
                params: {
                  target: { kind: "person", subject: "b", region: "sternum" },
                  at: "personal",
                },
              })
              .with(
                AutoMovieMotionHumanChain.subject("b").play({
                  name: "stand",
                  template: AutoMovieMotionHumanEveryday.stand,
                  params: { hold: 8 },
                }),
              ),
          );
          const arrival: number = event(performance, "a", 0, "arrive");
          const own: IAutoMovieMotionHumanPerformanceAim.IOwn = frame(body);
          const posture: IAutoMovieMotionHumanPosture =
            performance.posture("a")(arrival);
          function sternum(subject: string): ReturnType<ReturnType<typeof performance.prepareAim>> {
            return performance.prepareAim(
              { kind: "person", subject, region: "sternum" },
              own,
            )(arrival, posture);
          }
          const a: ReturnType<typeof sternum> = sternum("a");
          const b: ReturnType<typeof sternum> = sternum("b");
          const diagnostics: IMotionCaptureCase["diagnostics"] = [
            ...(a.success ? [] : a.errors), ...(a.warnings ?? []),
            ...(b.success ? [] : b.errors), ...(b.warnings ?? []),
          ];
          const performers: IMotionCaptureCase["performers"] = [
            figure(performance, "a", man),
            figure(performance, "b", partner, 0x7a8fa6),
          ];
          if (!a.success || !b.success)
            return { name, performers, diagnostics, times: [{ time: arrival, label: "arrive" }] };
          const pa: IAutoMovieVector3 = a.value.point;
          const pb: IAutoMovieVector3 = b.value.point;
          const gap: number = Math.hypot(pa.x - pb.x, pa.z - pb.z);
          const forward: IAutoMovieVector3 =
            AutoMovieEngineQuaternion.rotateVector(
              performance.bones("a")(arrival)[AutoMovieEngineBoneIndex.hips]!
                .worldRotation,
              { x: 0, y: 0, z: 1 },
            );
          const facing: number = angle(
            { x: forward.x, y: 0, z: forward.z },
            { x: pb.x - pa.x, y: 0, z: pb.z - pa.z },
          );
          return {
            name,
            times: [
              { time: 0, label: "start" },
              { time: arrival / 2, label: "walking" },
              {
                time: event(performance, "a", 0, "lastFootfall"),
                label: "last footfall",
              },
              { time: arrival, label: "arrive" },
            ],
            performers,
            ...(diagnostics.length === 0 ? {} : { diagnostics }),
            targets: [{ at: pb, radius: 0.03, color: 0xd04040 }],
            verdicts: [
              within(
                "gap error",
                Math.abs(gap - HUMAN_GAPS.personal),
                0.02,
                "mm",
              ),
              within("facing", facing, 5, "deg"),
              ...everydayVerdicts.standard(performance, "a", body),
            ],
          };
        },
      );
      if (approach !== null) out.push(approach);
    }

    if (wants("look")) {
      const points: IAutoMovieVector3[] = [
        {
          x: 2 * Math.sin((50 * Math.PI) / 180),
          y: 2.2,
          z: 2 * Math.cos((50 * Math.PI) / 180),
        },
        { x: 0, y: 0, z: 1.2 },
      ];
      const targets: IAutoMovieMotionTarget[] = points.map(
        (at: IAutoMovieVector3): IAutoMovieMotionTarget => ({
          kind: "point",
          at,
          frame: "world",
        }),
      );
      const performance: IAutoMovieMotionHumanPerformance.IView = one(
        AutoMovieMotionHumanChain.subject("a")
          .play({
            name: "look",
            template: AutoMovieMotionHumanEveryday.look,
            params: { target: targets[0]!, duration: 1.2 },
          })
          .play({
            name: "look",
            template: AutoMovieMotionHumanEveryday.look,
            params: { target: targets[1]!, duration: 1.2 },
          }),
      );
      const verdicts: IMotionCaptureCase.IVerdict[] = [];
      const times: IMotionCaptureCase.ITime[] = [{ time: 0, label: "start" }];
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      points.forEach((point: IAutoMovieVector3, i: number): void => {
        const t: number = event(performance, "a", i, "settled");
        times.push({
          time: t,
          label: i === 0 ? "side settled" : "floor settled",
        });
        const bones = bonesOf(t);
        for (const eye of ["leftEye", "rightEye"] as const) {
          const e = bones[AutoMovieEngineBoneIndex[eye]]!;
          verdicts.push(
            within(
              `${eye} on target ${i}`,
              angle(
                AutoMovieEngineQuaternion.rotateVector(e.worldRotation, {
                  x: 0,
                  y: 0,
                  z: 1,
                }),
                AutoMovieEngineVector3.subtract(point, e.worldPosition),
              ),
              2,
              "deg",
            ),
          );
        }
      });
      out.push({
        name: `everyday-look${suffix}`,
        times,
        performers: [figure(performance, "a", man)],
        targets: points.map((at: IAutoMovieVector3) => ({
          at,
          radius: 0.04,
          color: 0xd04040,
        })),
        verdicts: [
          ...verdicts,
          ...everydayVerdicts.standard(performance, "a", body),
        ],
      });
    }

    if (wants("gesture")) out.push(...everydayGestureCases(c));

    if (wants("rest")) {
      const places: [
        IAutoMovieMotionHumanRest.Place,
        IAutoMovieMotionHumanRest.Place,
      ][] = [
        ["pocket", "pocket"],
        ["hip", "hip"],
        ["crossed", "crossed"],
        ["claspedFront", "claspedFront"],
        ["claspedBehind", "claspedBehind"],
        ["behindHead", "behindHead"],
        ["side", "chinRest"],
      ];
      let chain: AutoMovieMotionHumanChain =
        AutoMovieMotionHumanChain.subject("a");
      for (const [left, right] of places)
        chain = chain.play({
          name: "rest",
          template: rest,
          params: { left, right, hold: 1.5 },
        });
      const performance: IAutoMovieMotionHumanPerformance.IView = one(chain);
      const verdicts: IMotionCaptureCase.IVerdict[] = everydayVerdicts.standard(
        performance,
        "a",
        body,
      );
      const times: IMotionCaptureCase.ITime[] = [];
      performance.segments("a").forEach((segment, i: number): void => {
        times.push({ time: segment.end - 0.05, label: places[i]![1] });
      });
      out.push({
        name: `everyday-rest${suffix}`,
        times,
        performers: [figure(performance, "a", man)],
        verdicts,
      });
    }

    out.push(...everydayPostureCases(c, wants));
    out.push(...everydayActionCases(c, wants));

    if (wants("brace")) {
      try {
        out.push(everydayBraceCase(c));
      } catch (error: unknown) {
        out.push(FamilyCaseKit.refused(`everyday-brace${suffix}`, error));
      }
    }

    if (wants("type")) out.push(...everydayTypeCases(c));
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}
const { figure, event, angle, perform, frame } = everydayCaseKit;

/*
 * The alternatives of `EverydayCasesFamily`'s site.
 */
type EverydayCasesFamily =
  | "approach"
  | "look"
  | "gesture"
  | "rest"
  | "seat"
  | "bend"
  | "step"
  | "brace"
  | "type"
  | "stance"
  | "kneel"
  | "seated"
  | "conversation";
