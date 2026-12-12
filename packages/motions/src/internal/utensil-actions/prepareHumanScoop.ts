import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Fit the spoon's course in the authored frame while holding the entry base. */
export function prepareHumanScoop(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IScoop>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const {
    spoon,
    side,
    frame,
    ready,
    loaded,
    lifted,
    food,
    scoopSeconds,
    liftSeconds,
  }: AutoMovieMotionHumanUtensilTasks.IScoop = context.params;
  const range: Parameters<typeof admitHumanNumericRange>[2] = { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" } as const;
  const scoop: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("scoopSeconds", scoopSeconds, range);
  const lift: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("liftSeconds", liftSeconds, range);
  if (!scoop.success || !lift.success)
    return {
      success: false,
      value: null,
      errors: [
        ...(scoop.success ? [] : scoop.errors),
        ...(lift.success ? [] : lift.errors),
      ].map((error) => ({
        ...error,
        performer: context.subject,
        location: { ...error.location, subject: context.subject, filmTime: context.offset },
      })),
    };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"loading" | "scooped" | "lifted">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "loading",
          length: scoop.value,
          fixed: true,
        },
        {
          name: "scooped",
          length: lift.value,
          fixed: true,
        },
        { name: "lifted", length: 0, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "loading" | "scooped" | "lifted" | "end"> = clock.value;
  const move: ReturnType<typeof AutoMovieMotionHumanCustody.move> = AutoMovieMotionHumanCustody.move(context, {
    phases,
    prop: spoon,
    lead: side,
    frame,
    path: [
      { time: "start", pose: ready },
      { time: "scooped", pose: loaded },
      { time: "lifted", pose: lifted },
    ],
  });
  const mount: ReturnType<typeof AutoMovieMotionHumanCustody.mount> | undefined = food === undefined || !move.success ? undefined
    : AutoMovieMotionHumanCustody.mount(context, {
      phases,
      time: "scooped",
      prop: food.prop,
      onto: spoon,
      point: food.point,
    });
  const loadedFood: boolean = mount?.success !== false;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: loadedFood ? phases : {
      ...phases,
      events: () => phases.events().filter(({ name }) => name !== "scooped"),
    },
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: mount?.success === true ? [move, mount] : [move],
    ...(loadedFood ? { decisive: "scooped" } : {}),
    family: "scoop",
    interrupts: defineHumanCuts({
      rows: [
        { target: "handToFace", window: { start: 1, end: 1 }, keep: ["grip"] },
        { target: "scoop", window: { start: 1, end: 1 }, keep: ["grip"] },
        { target: "putDown", window: { start: 1, end: 1 }, keep: ["grip"] },
      ],
    }),
  });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(mount !== undefined && !mount.success ? (mount.warnings ?? []) : []),
    ...(prepared.warnings ?? []),
  ];
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  return mount?.success === false
    ? {
        success: false,
        value: prepared.value,
        errors: [...mount.errors, ...(prepared.success ? [] : prepared.errors)],
        ...findings,
      }
    : { ...prepared, ...findings };
}
