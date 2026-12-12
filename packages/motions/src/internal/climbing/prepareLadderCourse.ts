import { AutoMovieEngineVector3 } from "@automovie/engine";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanLadder,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPhasesRanged,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionManner,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import type { IAdmitted } from "./admit-ladder-climb/IAdmitted";
import { admitLadderClimb } from "./admitLadderClimb";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { RUNG } from "./human-ladder/RUNG";
import { prepareRung } from "./human-ladder/prepareRung";
import type { IPair } from "./ladder-access-rails/IPair";
import type { IRail } from "./ladder-access-rails/IRail";
import { prepareRead } from "./ladder-access-rails/prepareRead";
import { FASTEST } from "./prepare-ladder-course/FASTEST";
import type { ILadderClose } from "./prepare-ladder-course/ILadderClose";
import type { ILadderCourse } from "./prepare-ladder-course/ILadderCourse";
import type { ILadderGrip } from "./prepare-ladder-course/ILadderGrip";
import type { IMove } from "./prepare-ladder-course/IMove";
import type { IPart } from "./prepare-ladder-course/IPart";
import { ORDER } from "./prepare-ladder-course/ORDER";
import { SLOWEST } from "./prepare-ladder-course/SLOWEST";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { admitLadderRange } from "./admitLadderRange";

/** Bind the existing four-beat ladder schedule to the chosen grip material. */
export function prepareLadderCourse(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  ladder: IAutoMovieMotionHumanLadder.ILadder,
  count: number,
  grips: "rungs" | "rails",
  manner?: IAutoMovieMotionManner,
): IAutoMovieResult<ILadderCourse, IAutoMovieMotionError, null> {
  const base: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!base.success) return base;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!binding.success) return binding;
  const prop: IAutoMovieMotionHumanPropReader = binding.value;
  const { motion, point, poseAt, hasArticulations, mounted, worn, held }: typeof prop.prop = prop.prop;
  if (
    motion !== undefined || point !== undefined || poseAt !== undefined ||
    hasArticulations === true || mounted !== undefined || worn !== undefined ||
    held !== undefined
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "ladder",
      value: subject,
      reason: "the ladder route requires stationary grip and foothold sites",
      fix: "stage the ladder as a stationary fixture",
    }]);
  const rails: IPair | undefined = grips === "rungs"
    ? undefined
    : prepareRead(prop, prepareHumanFrame(ladder.frame))(context.offset);
  if (grips === "rails" && rails === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "route.grips",
      value: grips,
      reason: "one or both upright side rails are missing",
      fix: "stage an upright side rail on either side of the rungs",
    }]);
  const at: ReturnType<typeof prepareRung> =
    prepareRung(ladder);
  const entry: ReturnType<typeof admitLadderClimb> = admitLadderClimb(context, ladder, count);
  if (!entry.success) return entry;
  const admitted: IAdmitted = entry.value;
  const left: ReturnType<typeof handGripsFor> = handGripsFor("left");
  if (!left.success) return withContactWarnings(left, entry);
  const right: ReturnType<typeof handGripsFor> = handGripsFor("right");
  if (!right.success) return withContactWarnings(right, entry, left);

  const handGrips: Readonly<Record<AutoMovieHumanSide, readonly ILadderGrip[]>> = {
    left: left.value,
    right: right.value,
  };
  const feet: Readonly<Record<AutoMovieHumanSide, readonly IAutoMovieMotionHumanBase.IHoldTarget[]>> = {
    left: footholds("left"),
    right: footholds("right"),
  };

  // The schedule: the hands' reach, then four beats a rung. Each phase is
  // named by the instant it opens, which is the arrival of the move before;
  // the last arrival is the end.
  // The climber reaches first with the dominant hand, its foot after it.
  const order: readonly IPart[] =
    AutoMovieMotionHumanDominance.of(context).hand === "right"
      ? ORDER
      : [...ORDER.slice(2), ...ORDER.slice(0, 2)];
  const moves: IMove[] = [];
  for (let n: number = 1; n <= count; ++n)
    for (const [i, part] of order.entries()) moves.push({ part, n, i });
  const arrivals: string[] = [
    "handsOn",
    ...moves.map(
      (move: IMove): string => `${move.part.limb}Contact${move.n}`,
    ),
  ];
  // A beat is a quarter of a rung at the climber's cadence, read at their
  // skill between the slowest and the fastest measured. Each beat is its own
  // trial of that cadence, so a novice's beats are uneven and an elite's
  // nearly regular.
  const beat: IAutoMovieMotionHumanPhasesRanged = {
    type: "range",
    range: {
      key: "ladder.beat",
      novice: 60 / (SLOWEST * ORDER.length),
      elite: 60 / (FASTEST * ORDER.length),
      unit: "s",
      axis: "timing",
      scatter: [0.12, 0.05],
      source: {
        type: "cited",
        citation:
          "Barron et al. 2017, the climb-assist study: 17 to 34.5 rungs a minute on short fixed ladders, four beats a rung; the beat-to-beat scatter (12 % novice, 5 % elite) is provisional, the whole-body stage scatter the floor family declares",
      },
    },
  };
  let reach: number = 0;
  const warnings: IAutoMovieMotionError[] = [];
  for (const side of ["left", "right"] as const) {
    const hand: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, {
        target: { type: "link", link: `${side}Hand` },
      })(0);
    if (!hand.success) return withContactWarnings(hand, entry, left, right, { warnings });
    warnings.push(...(hand.warnings ?? []));
    reach = Math.max(reach, AutoMovieEngineVector3.distance(
      hand.value.position,
      grip(side, admitted.hands).point,
    ));
  }
  const names: Record<string, string> = {
    end: arrivals.at(-1)!,
    ...Object.fromEntries(
      moves.map((move: IMove, j: number): [string, string] => [
        arrivals[j]!,
        `${move.part.limb}Release${move.n}`,
      ]),
    ),
  };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "reach",
          length: { type: "aimed", reach, target: 2 * RUNG },
          event: false,
        },
        ...arrivals.slice(0, -1).map(
          (arrival: string): IAutoMovieMotionHumanPhases.IPhase<string> => ({
            name: arrival,
            length: beat,
          }),
        ),
      ],
      names,
      manner: manner,
    });

  if (!clock.success) return withContactWarnings(clock, entry, left, right, { warnings });
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;

  // Each stance holds every limb where its moves have brought it: a hand on
  // its rung, a foot on the floor until its first move and on its rung after.
  // A level is the rung of each limb, in the climber's `order`.
  const levels: number[][] = [
    order.map((part: IPart): number => part.hand ? admitted.hands : 0),
  ];
  for (const move of moves)
    levels.push(
      levels
        .at(-1)!
        .map((rung: number, i: number): number =>
          i !== move.i
            ? rung
            : move.part.hand
              ? admitted.hands + move.n
              : move.n,
        ),
    );
  function stance(
    arrival: string,
    level: readonly number[],
  ): IAutoMovieMotionHumanBase.IHangStance<string> {
    return {
      time: arrival === arrivals.at(-1) ? "end" : arrival,
      holds: order.map(
        (
          part: IPart,
          i: number,
        ): IAutoMovieMotionHumanBase.IHold => {
          const { side, hand }: IPart = part;
          if (hand)
            return {
              effector: { type: "hand", side },
              target: grip(side, level[i]!).target,
            };
          return {
            effector: { type: "foot", side },
            target: feet[side][level[i]!]!,
          };
        },
      ),
    };
  }
  function onRung(
    index: number,
    point: IAutoMovieVector3,
  ): IAutoMovieMotionHumanBase.IHoldTarget {
    return {
      type: "offset",
      of: {
        type: "site",
        entity: subject,
        site: `rung${index}`,
      },
      axes: "world",
      transform: {
        position: AutoMovieEngineVector3.subtract(
          point,
          ladder.rungs![index - 1]!.center,
        ),
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
  }
  const stances: IAutoMovieMotionHumanBase.IHangStance<string>[] = levels.map(
    (
      level: number[],
      j: number,
    ): IAutoMovieMotionHumanBase.IHangStance<string> =>
      stance(arrivals[j]!, level),
  );
  // Each hand grasps its first hold from `handsOn` and each later one from
  // its contact; it lets go at its next release, the last hold at the end.
  const closes: ILadderClose[] = (["left", "right"] as const).flatMap(
    (side: AutoMovieHumanSide): ILadderClose[] => {
      const limb: string = `${side}Hand`;
      return Array.from(
        { length: count + 1 },
        (_, n: number): ILadderClose => ({
          side,
          site: site(side, admitted.hands + n),
          start: n === 0 ? "handsOn" : `${limb}Contact${n}`,
          ...(n === count ? {} : { end: `${limb}Release${n + 1}` }),
        }),
      );
    },
  );
  return withContactWarnings({ ...clock, value: { phases, stances, defaults: admitted.defaults, closes } }, entry, left, right, { warnings });

  function site(side: AutoMovieHumanSide, index: number): string {
    return rails?.[side]?.id ?? `rung${index}`;
  }

  function grip(side: AutoMovieHumanSide, index: number): ILadderGrip {
    return handGrips[side][index - admitted.hands]!;
  }

  function handGripsFor(side: AutoMovieHumanSide): IAutoMovieResult<ILadderGrip[], IAutoMovieMotionError, null> {
    const rail: IRail | undefined = rails?.[side];
    const grips: ILadderGrip[] = [];
    for (let step: number = 0; step <= count; ++step) {
      const index: number = admitted.hands + step;
      if (rail === undefined) {
        const point: IAutoMovieVector3 = at(index, admitted.lane[side]);
        grips.push({ point, target: onRung(index, point) });
        continue;
      }
      const height: number = ladder.rungs![index - 1]!.center.y;
      const along: number = (height - rail.center.y) / rail.axis.y;
      const available: ReturnType<typeof admitLadderRange> = admitLadderRange(
        context,
        rail.id,
        along,
        -rail.half,
        rail.half,
        "m",
      );
      if (!available.success) return available;
      const position: IAutoMovieVector3 =
        AutoMovieEngineVector3.scale(rail.axis, along);
      grips.push({
        point: AutoMovieEngineVector3.add(rail.center, position),
        target: {
          type: "offset",
          of: { type: "site", entity: subject, site: rail.id },
          axes: "world",
          transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        },
      });
    }
    return { success: true, value: grips };
  }

  function footholds(side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.IHoldTarget[] {
    return [
      { type: "surface", under: admitted.toes[side] },
      ...Array.from({ length: count }, (_: unknown, i: number): IAutoMovieMotionHumanBase.IHoldTarget =>
        onRung(i + 1, at(i + 1, admitted.feet[side], "crown")),
      ),
    ];
  }
}
