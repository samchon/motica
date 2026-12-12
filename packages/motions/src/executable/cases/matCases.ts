import { AutoMovieArchetypeSeat } from "@automovie/archetypes";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieComposition,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { requireArchetypeFixture } from "../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanMat } from "../../exercise/AutoMovieMotionHumanMat";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the mat exercises from quiet standing: two push-ups in
 * each variant, a two-second side plank on each arm and a round of the sun
 * salutation.
 *
 * - `mat-pushUp-<variant>`: `standard`, `wide` and `pike` on the floor;
 *   `incline` with the palms on a backless bench's front edge 0.9 m ahead,
 *   facing the performer; `decline` with the toes on its front edge 1 m
 *   behind. Those spacings are the template's own plan test's.
 * - `mat-sidePlank-<side>`: the plank turned onto the `side` hand.
 * - `mat-sunSalutation`: one round, the downward dog held a second.
 *
 * Every case reports foot slip at most 5 mm within each plant and no
 * range-of-motion overshoot, and draws as its own cells the way down from
 * standing (`palms`, `stepBack`, `plank`), so each stance's arrival is read
 * against its second, then each repetition's `bottom` and `top`, the plank's
 * `sided` and `held`, or the round's `raised`, `lowered`, `upward`,
 * `downward`, `folded` and `reached`.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* matCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  for (const id of bodies) {
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const who: FamilyCaseKit.IBody = FamilyCaseKit.body(id);
    for (const variant of VARIANTS) {
      const props: IAutoMovieMotionHumanProp[] =
        variant === "incline"
          ? [bench(INCLINE_EDGE, 180)]
          : variant === "decline"
            ? [bench(DECLINE_EDGE, 0)]
            : [];
      yield take(
        who,
        `mat-pushUp-${variant}${suffix}`,
        AutoMovieMotionHumanChain.subject("a").play({
          name: "pushUp",
          template: AutoMovieMotionHumanMat.pushUp,
          params: {
            count: 2,
            variant,
            ...(props.length === 0 ? {} : { on: BENCH }),
          },
        }).node,
        props,
        [...DOWN, "bottom1", "top1", "bottom2", "top2"],
      );
    }
    for (const side of SIDES)
      yield take(
        who,
        `mat-sidePlank-${side}${suffix}`,
        AutoMovieMotionHumanChain.subject("a").play({
          name: "sidePlank",
          template: AutoMovieMotionHumanMat.sidePlank,
          params: { hold: 2, side },
        }).node,
        [],
        [...DOWN, "sided", "held"],
      );
    yield take(
      who,
      `mat-sunSalutation${suffix}`,
      AutoMovieMotionHumanChain.subject("a").play({
        name: "sunSalutation",
        template: AutoMovieMotionHumanMat.sunSalutation,
        params: { hold: 1 },
      }).node,
      [],
      ["raised", ...DOWN, "lowered", "upward", "downward", "folded", "reached"],
    );
  }
}

/*
 * One mat case: the performance of a standing performer, its verdicts and its
 * named cells, or the refusal it throws.
 * Parameter who: The body.
 * Parameter name: The case.
 * Parameter composition: The set.
 * Parameter props: The bench, when the set bears on one.
 * Parameter cues: The events drawn as cells.
 * Returns: The case.
 */
function take(
  who: FamilyCaseKit.IBody,
  name: string,
  composition: IAutoMovieComposition,
  props: readonly IAutoMovieMotionHumanProp[],
  cues: readonly string[],
): IMotionCaptureCase {
  let performance: IAutoMovieMotionHumanPerformance.IView;
  // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
  try {
    performance = FamilyCaseKit.perform(
      "mat",
      [{ subject: "a", body: who.body }],
      composition,
      props,
    );
  } catch (error) {
    return FamilyCaseKit.refused(name, error);
  }
  return {
    name,
    times: TouchVerdicts.times(
      performance.end,
      0.25,
      cues.map((cue: string): [number, string] => [
        TouchVerdicts.event(performance, "a", cue),
        cue,
      ]),
    ),
    performers: [FamilyCaseKit.figure(performance, who.man)],
    solids: props.map(
      (prop: IAutoMovieMotionHumanProp): IMotionCaptureCase.ISolid =>
        FamilyCaseKit.solid(performance, prop, BENCH_COLOR),
    ),
    verdicts: everydayVerdicts.standard(performance, "a", who.body),
  };
}

/*
 * A backless bench with its seat's front edge `edge` metres along the
 * performer's facing, the edge toward the performer.
 * Parameter edge: The front edge's floor distance, negative behind.
 * Parameter yaw: Degrees about +Y; 180 turns the front toward a performer
 * behind the bench.
 * Returns: The prop.
 */
function bench(edge: number, yaw: number): IAutoMovieMotionHumanProp {
  const model =
    requireArchetypeFixture(AutoMovieArchetypeSeat.create({ kind: "backlessBench" }));
  const seat: IAutoMovieAffordance | undefined = model.affordances.find(
    (affordance: IAutoMovieAffordance): boolean => affordance.id === "seat",
  );
  if (seat === undefined)
    throw new Error("A backless bench declares its seat");
  // The seat's front edge lies `forward` ahead of the bench's origin in its own
  // frame; turned by `yaw`, it lies that far toward the performer.
  const forward: number = seat.frame.translation.z;
  return AutoMovieMotionHumanObject.prop(SUBJECT, model, {
    at: { x: 0, y: 0, z: yaw === 0 ? edge - forward : edge + forward },
    yaw,
  });
}

/*
 * The push-up variants, in capture order.
 */
const VARIANTS = [
  "standard",
  "wide",
  "pike",
  "incline",
  "decline",
] as const satisfies readonly AutoMovieMotionHumanMat.PushUpVariant[];

/*
 * The events of the way down from standing into the front support, which
 * every case takes: the palms laid down, one foot stepped back and the other
 * set beside it (a decline's `plank` is the second foot lifted onto the
 * bench).
 */
const DOWN: readonly string[] = ["palms", "stepBack", "plank"];

/*
 * The side plank's bearing hands, in capture order.
 */
const SIDES = [
  "left",
  "right",
] as const satisfies readonly AutoMovieHumanSide[];

/*
 * The bench prop's subject id.
 */
const SUBJECT: string = "bench";

/*
 * The bench's seat, the raised surface an incline or decline set bears on.
 */
const BENCH: IAutoMovieMotionTarget = {
  kind: "prop",
  subject: SUBJECT,
  point: "seat",
};

/*
 * Metres ahead of the performer to the incline bench's front edge.
 */
const INCLINE_EDGE: number = 0.9;

/*
 * Metres to the decline bench's front edge, behind the performer: the reach
 * the template's own decline set stages its toes at (AutoMovieMotionHumanMat
 * test, bench(-1)); 1.2 m left the toes 171 mm short of the seat at bear3.
 */
const DECLINE_EDGE: number = -1;

/*
 * The bench's drawn colour.
 */
const BENCH_COLOR: number = 0x8a6a4a;
