import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineDefaultHumanoidRom,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanStretch,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanStretching } from "../../exercise/AutoMovieMotionHumanStretching";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";
import { stretchSelfContactVerdicts } from "./internal/stretchSelfContactVerdicts";

/*
 * Capture cases of the standing stretches, each held 3 s on the right side at
 * moderate depth from quiet standing (`IAutoMovieMotionHumanStretch.Kind`).
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot
 * (`everydayVerdicts.standard`), and a dynamic margin of stability (Hof 2005)
 * of at least 0 mm inside the planted feet's base through the whole stretch;
 * the calf stretch and the yoga poses on a split stance also keep the rear
 * ankle within 5 mm of its standing height through the hold, the heel down,
 * and the calf stretch's rear shank leans within 2 degrees of the depth's
 * share of the ankle's dorsiflexion range at mid-hold. The three self-contact
 * cases also read the touching surfaces and the shape of the displayed limbs
 * across the hold. A refused action shows its refusal.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function stretchCases(
  bodies: readonly string[] = ["m-average"],
): IMotionCaptureCase[] {
  const kinds = [
    "neckSide",
    "crossBody",
    "overheadSide",
    "calf",
    "quadriceps",
    "tree",
    "warriorOne",
    "warriorTwo",
    "triangle",
  ] satisfies readonly IAutoMovieMotionHumanStretch.Kind[];
  return bodies.flatMap((id) => {
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const { man, body } = FamilyCaseKit.body(id);
    const out: IMotionCaptureCase[] = [];
    for (const kind of kinds) {
      const name: string = `stretch-${kind}${suffix}`;
      const performance = FamilyCaseKit.attempt(out, name, () =>
        FamilyCaseKit.perform(
          "stretch",
          [{ subject: "a", body }],
          AutoMovieMotionHumanChain.subject("a").play({
            name: "stretch",
            params: { kind, side: "right", hold: 3, depth: "moderate" },
            template: AutoMovieMotionHumanStretching.stretch,
          }).node,
        ),
      );
      if (performance === null) continue;
      const reachEnd: number = FamilyCaseKit.event(performance, "reachEnd", "a");
      const release: number = FamilyCaseKit.event(performance, "release", "a");
      const contact = kind === "crossBody" || kind === "quadriceps" || kind === "tree"
        ? stretchSelfContactVerdicts(performance, body, kind, reachEnd, release)
        : undefined;
      const stable = FamilyCaseKit.stability(
        performance,
        "a",
        body,
        0,
        performance.end,
      );
      out.push({
        name,
        times: FamilyCaseKit.times(performance, 0.5, [
          [reachEnd, "reachEnd"],
          [(reachEnd + release) / 2, "hold"],
          [release, "release"],
        ]),
        performers: [FamilyCaseKit.figure(performance, man, "a")],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", body),
          {
            name: "least margin of stability inside the feet's base",
            passed: stable.value >= 0,
            detail: `${(stable.value * 1000).toFixed(1)} mm at ${stable.time.toFixed(2)} s (limit 0.0 mm)`,
          },
          ...(kind === "calf"
            ? [
                heelDown(performance, "rightFoot", reachEnd, release),
                rearLean(performance, (reachEnd + release) / 2),
              ]
            : kind === "warriorOne" || kind === "warriorTwo" || kind === "triangle"
              ? [heelDown(performance, "leftFoot", reachEnd, release)]
              : (contact?.value ?? [])),
        ],
        ...(contact === undefined ? {} : { diagnostics: [
          ...(contact.success ? [] : contact.errors), ...(contact.warnings ?? []),
        ] }),
      });
    }
    return out;
  });
}

/**
 * The rear ankle's worst rise over its standing height through a split
 * stance's hold: a heel that leaves the floor lifts the ankle with it.
 *
 * @param performance The performance.
 * @param foot The rear foot's bone.
 * @param from The hold's start, seconds.
 * @param to The hold's end, seconds.
 * @returns The verdict.
 */
function heelDown(
  performance: IAutoMovieMotionHumanPerformance.IView,
  foot: "leftFoot" | "rightFoot",
  from: number,
  to: number,
): IMotionCaptureCase.IVerdict {
  const bones: ReturnType<typeof performance.bones> = performance.bones("a");
  const ankle = (t: number): number =>
    bones(t)[AutoMovieEngineBoneIndex[foot]]!.worldPosition.y;
  const standing: number = ankle(0);
  let worst: number = 0;
  for (let t: number = from; t <= to + 1e-9; t += 1 / 48)
    worst = Math.max(worst, Math.abs(ankle(t) - standing));
  return everydayVerdicts.within(
    "rear ankle at its standing height through the hold",
    worst,
    0.005,
    "mm",
  );
}

/**
 * The calf stretch's rear shank lean from the vertical at a second of the
 * hold against the lean the stretch takes: the depth's share the plan
 * reports (`stretch.moderate`) of the right ankle's dorsiflexion range in the
 * default humanoid range table.
 *
 * @param performance The performance.
 * @param time The second read.
 * @returns The verdict, within 2 degrees.
 */
function rearLean(
  performance: IAutoMovieMotionHumanPerformance.IView,
  time: number,
): IMotionCaptureCase.IVerdict {
  const share: number = Number(
    performance
      .segments("a")[0]!
      .motion.defaults.find(
        (use: IAutoMovieMotionHumanDefault.IUse): boolean => use.key === "stretch.moderate",
      )?.value ?? Number.NaN,
  );
  const range: number =
    AutoMovieEngineDefaultHumanoidRom.rightFoot?.flexion?.max ?? Number.NaN;
  const bones = performance.bones("a")(time);
  const knee = bones[AutoMovieEngineBoneIndex.rightLowerLeg]!.worldPosition;
  const ankle = bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
  const lean: number =
    (Math.atan2(Math.hypot(knee.x - ankle.x, knee.z - ankle.z), knee.y - ankle.y) * 180) /
    Math.PI;
  const error: number = Math.abs(lean - share * range);
  return {
    name: "rear shank lean at the depth's share of the ankle's dorsiflexion range",
    passed: error <= 2,
    detail: `${lean.toFixed(1)} degrees against ${(share * range).toFixed(1)} (limit 2.0)`,
  };
}
