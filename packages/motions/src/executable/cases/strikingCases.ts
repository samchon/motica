import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanStrikingRecord,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanWeaponDefenceClassify } from "../../internal/weapon-defence/humanWeaponDefenceClassify";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { StrikingEventVerdicts } from "./StrikingEventVerdicts";
import { StrikingLimb } from "./StrikingLimb";
import { StrikingVerdicts } from "./StrikingVerdicts";
import { strikingScenarios } from "./strikingScenarios";
import { isHumanMotionAbort } from "../../internal/human-refusal-diagnostics/humanMotionAbort";

/*
 * Capture cases of the striking laws on the polygon man, for what the numeric
 * tests cannot show: whether a strike reads as the technique, whether the body
 * carries it, and what the limb meets.
 *
 * Every body of `MotionBodies.SWEEP` plays subject `a` of every scenario of
 * strikingScenarios, one case per family and body (`<family>-<body>`).
 * Its partner, subject `b`, is the average man, except that the tall man and
 * the small woman face each other, so the sweep holds the largest stature
 * difference both ways. The observed cover uses the average body only.
 *
 * Each case draws the launch, the chamber or mid-delivery, the stop (or the
 * planned contact) and the end of every strike, trails the striking wrist or
 * ankle and marks the planned contact point. Its verdicts are those of
 * StrikingVerdicts for every strike, the defence verdict of every
 * defence, and, where the scenario carries a late redirect, its refusal. The
 * metrics name the partner and the gap, and for each kick that reaches its
 * chamber key before any stop the heights of its knee, its hip, its target and
 * the defender's shoulders at that key, for the side-sheet review.
 * Parameter family: One scenario family, or all when absent.
 * Parameter only: Keeps the cases whose name it accepts, the others not being
 * built; every case when absent.
 * Returns: The cases, each built as it is read.
 */
export function* strikingCases(
  family?: string,
  only?: (name: string) => boolean,
): Iterable<IMotionCaptureCase> {
  // The cases kept, each with its performer and partner.
  const kept: IKept[] = [];
  for (const who of MotionBodies.SWEEP)
    for (const scenario of strikingScenarios.FAMILIES) {
      if (family !== undefined && family !== scenario) continue;
      if (scenario === "striking-observed-cover" && who !== "m-average")
        continue;
      const name: string = `${scenario}-${who}`;
      if (only !== undefined && !only(name)) continue;
      const partner: string =
        who === "m-tall"
          ? "f-small"
          : who === "f-small"
            ? "m-tall"
            : "m-average";
      kept.push({ name, scenario, who, partner });
    }

  // Every person those cases draw, prepared once for all of them.
  const names: string[] = kept
    .flatMap((c: IKept): string[] => [c.who, c.partner])
    .filter(
      (value: string, at: number, list: readonly string[]): boolean =>
        list.indexOf(value) === at,
    );
  const people: IPerson[] = names.map((name: string): IPerson => {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(name);
    return {
          man,
          body: AutoMovieMotionHumanBody.create(
            man.body.skeleton,
            man.body.profile,
          ),
        };
  });
  for (const c of kept)
    yield build(
      c.name,
      c.scenario,
      people[names.indexOf(c.who)]!,
      people[names.indexOf(c.partner)]!,
      c.partner,
    );
}

/*
 * The knee and hip bone places of each side's leg.
 */
const LEG_BONES: Readonly<
  Record<AutoMovieHumanSide, { knee: number; hip: number }>
> = {
  left: {
    knee: AutoMovieEngineBoneIndex.leftLowerLeg,
    hip: AutoMovieEngineBoneIndex.leftUpperLeg,
  },
  right: {
    knee: AutoMovieEngineBoneIndex.rightLowerLeg,
    hip: AutoMovieEngineBoneIndex.rightUpperLeg,
  },
};

/*
 * A case kept: its name, scenario, performer and partner.
 */
interface IKept {
  /*
   * The case's name.
   */
  name: string;

  /*
   * Its scenario family.
   */
  scenario: string;

  /*
   * The performer's population name.
   */
  who: string;

  /*
   * The partner's population name.
   */
  partner: string;
}

/*
 * A prepared polygon man and the motion body read from it.
 */
interface IPerson {
  /*
   * The polygon man drawn.
   */
  man: humanPolygonMan.IPolygonMan;

  /*
   * Its motion body.
   */
  body: IAutoMovieMotionHumanBody;
}
/*
 * The record of `IThrownOther`'s site.
 */
type IThrownOther = { id: string; body: IAutoMovieMotionHumanBody };

/*
 * One strike of a case: who throws it, at whom, and its segment.
 */
interface IThrown {
  /*
   * The striker's subject id.
   */
  id: string;

  /*
   * The striker's body.
   */
  body: IAutoMovieMotionHumanBody;

  /*
   * The other person, when there is one.
   */
  other: IThrownOther | undefined;

  /*
   * The strike's segment.
   */
  segment: IAutoMovieMotionHumanSegment;
}
/*
 * The record of `IBuildTargetsItem`'s site.
 */
type IBuildTargetsItem = {
  at: IAutoMovieVector3;
  radius: number;
  color: number;
};

/*
 * The record of `IBuildTrailsItem`'s site.
 */
type IBuildTrailsItem = { color: number; points: IAutoMovieVector3[] };

/*
 * Build one case: run the scenario's performance for the two bodies and read
 * its instants, overlays, verdicts and metrics from the displayed poses.
 */
function build(
  name: string,
  scenario: string,
  A: IPerson,
  B: IPerson,
  partner: string,
): IMotionCaptureCase {
  let s: strikingScenarios.IScenario;
  let performance: IAutoMovieMotionHumanPerformance.IView;
  let expected: string | undefined;
  try {
    s = strikingScenarios(A.body, B.body)[scenario]!();
    expected = s.refuses;
    performance = perform(s.a);
  } catch (error) {
    // A refusal the scenario expects is its admission's answer.
    if (
      expected !== undefined &&
      isHumanMotionAbort(error) &&
      error.axis === expected
    )
      return {
        ...FamilyCaseKit.refused(name, error),
        verdicts: [{ name: "refused as expected", passed: true, detail: error.message }],
      };
    return FamilyCaseKit.refused(name, error);
  }
  function perform(
    a: AutoMovieMotionHumanChain,
  ): IAutoMovieMotionHumanPerformance.IView {
    return requireCapturePerformance({
      seed: s.coverAfterContact?.seed ?? scenario,
      performers: [
        {
          subject: "a",
          body: A.body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        ...(s.b === undefined
          ? []
          : [
              {
                subject: "b",
                body: B.body,
                at: { x: 0, y: 0, z: s.gap },
                yaw: 180,
                proficiency: { type: "level", level: "trained" } as const,
              },
            ]),
      ],
      composition: (s.b === undefined ? a : a.with(s.b)).node,
    });
  }
  const people: Omit<IThrown, "segment">[] = [
    {
      id: "a",
      body: A.body,
      other: s.b === undefined ? undefined : { id: "b", body: B.body },
    },
    ...(s.b === undefined
      ? []
      : [{ id: "b", body: B.body, other: { id: "a", body: A.body } }]),
  ];
  const times: IMotionCaptureCase.ITime[] = [];
  const trails: IBuildTrailsItem[] = [];
  const targets: IBuildTargetsItem[] = [];
  const verdicts: IMotionCaptureCase.IVerdict[] = [];
  const chambers: Record<string, Record<string, number>> = {};
  for (const p of people)
    for (const g of performance.segments(p.id)) {
      if (g.name === "defend")
        verdicts.push(StrikingEventVerdicts.defence(p.id, g));
      if (g.name !== "punch" && g.name !== "kick" && g.name !== "knee")
        continue;
      const record: IAutoMovieMotionHumanStrikingRecord.IRecord | undefined =
        StrikingLimb.record(g);
      // A feint carries no strike record: its stop, where a guard held it,
      // is the performer's first hit within the act.
      const stop: number | undefined =
        record?.stop(g.end) ??
        ((g.params as StrikingVerdicts.IDeclared).feint === undefined
          ? undefined
          : performance
              .hits()
              .find(
                (hit) =>
                  hit.actor === p.id &&
                  hit.time >= g.entryTime &&
                  hit.time <= g.end,
              )?.time);
      const contact: number = stop ?? StrikingVerdicts.peak(g);
      const limb: StrikingLimb.End = StrikingLimb.end(
        performance,
        p.id,
        g,
        contact,
      );
      const chamber: number | undefined = StrikingVerdicts.at(g, "chamber");
      times.push({ time: g.entryTime, label: `${p.id} ${g.id} launch` });
      times.push(
        chamber !== undefined && chamber > g.entryTime
          ? { time: chamber, label: `${p.id} chamber` }
          : { time: (g.entryTime + contact) / 2, label: `${p.id} mid` },
      );
      times.push({
        time: contact,
        label: `${p.id} ${stop === undefined ? "contact" : "stop"}`,
      });
      times.push({ time: g.end, label: `${p.id} end` });

      // The striking end joint's trail and the planned contact point.
      const points: IAutoMovieVector3[] = [];
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones(p.id);
      for (let t: number = g.entryTime; t <= g.end + 1e-9; t += 1 / 48)
        points.push(bonesOf(t)[AutoMovieEngineBoneIndex[limb]]!.worldPosition);
      trails.push({ color: p.id === "a" ? 0xd0503c : 0x3c7ad0, points });
      if (record !== undefined)
        targets.push({ at: record.planned, radius: 0.02, color: 0xe0c040 });

      // A measurement for the review of the side sheets, not a bound: how
      // high the kicking knee is at the chamber key against the target and
      // the defender's shoulders, when the kick reaches that key before any
      // stop.
      if (
        g.name === "kick" &&
        record !== undefined &&
        chamber !== undefined &&
        chamber > g.entryTime &&
        chamber <= g.end &&
        (stop === undefined || chamber <= stop)
      ) {
        const side: AutoMovieHumanSide = StrikingLimb.side(limb);
        const shown: StrikingLimb.Bones = bonesOf(chamber);
        const others: StrikingLimb.Bones | undefined =
          p.other === undefined
            ? undefined
            : performance.bones(p.other.id)(chamber);
        chambers[`${p.id} ${g.id}`] = {
          knee: shown[LEG_BONES[side].knee]!.worldPosition.y,
          hip: shown[LEG_BONES[side].hip]!.worldPosition.y,
          target: record.planned.y,
          ...(others === undefined
            ? {}
            : {
                shoulders:
                  (others[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition
                    .y +
                    others[AutoMovieEngineBoneIndex.rightUpperArm]!
                      .worldPosition.y) /
                  2,
              }),
        };
      }
      verdicts.push(
        ...StrikingVerdicts({
          performance,
          id: p.id,
          body: p.body,
          other: p.other,
          segment: g,
          limb,
          record,
          stop,
          meets: s.meets[g.id],
        }),
      );
    }

  const cover =
    s.coverAfterContact === undefined
      ? undefined
      : observeCover(performance, s.coverAfterContact.strike, times, verdicts);

  // A redirect after the chamber key must be refused.
  if (s.late !== undefined) {
    const late: AutoMovieMotionHumanChain = s.late;
    verdicts.push(
      StrikingEventVerdicts.refusal(
        (): IAutoMovieMotionHumanPerformance.IView => perform(late),
      ),
    );
  }
  times.sort(
    (x: IMotionCaptureCase.ITime, y: IMotionCaptureCase.ITime): number =>
      x.time - y.time,
  );
  const ghosts: IMotionCaptureCase.IGhost[] = [];
  if (s.ghost !== undefined) {
    const source: IAutoMovieMotionHumanPerformance.IView = perform(s.ghost);
    ghosts.push({
      id: "uninterrupted",
      body: A.man.body,
      pose: source.pose("a"),
      opacity: 0.3,
    });
  }
  return {
    name,
    times,
    performers: [
      {
        id: "a",
        body: A.man.body,
        pose: performance.pose("a"),
      },
      ...(s.b === undefined
        ? []
        : [
            {
              id: "b",
              body: B.man.body,
              pose: performance.pose("b"),
              color: 0x7a8fa6,
            },
          ]),
    ],
    ghosts,
    trails,
    targets,
    verdicts,
    metrics: {
      ...(s.b === undefined ? {} : { partner, gap: s.gap }),
      ...(cover === undefined ? {} : { cover }),
      chambers,
    },
  };
}

/*
 * Check the visible response against first physical contact and both clocks.
 */
function observeCover(
  performance: IAutoMovieMotionHumanPerformance.IView,
  strike: string,
  times: IMotionCaptureCase.ITime[],
  verdicts: IMotionCaptureCase.IVerdict[],
): Record<string, number | string> | undefined {
  const name: string = "cover starts after first physical contact";
  const attack: IAutoMovieMotionHumanSegment | undefined = performance
    .segments("a")
    .find((segment) => segment.id === strike);
  const defence: IAutoMovieMotionHumanSegment | undefined = performance
    .segments("b")
    .find((segment) => segment.name === "defend");
  const stop: number | undefined =
    attack === undefined
      ? undefined
      : StrikingLimb.record(attack)?.stop(attack.end);
  const [read, set, plannedContact]: (number | undefined)[] =
    defence === undefined
      ? []
      : ["read", "set", "contact"].map((key) =>
          StrikingVerdicts.at(defence, key),
        );
  if (
    read === undefined ||
    set === undefined ||
    plannedContact === undefined ||
    stop === undefined
  ) {
    verdicts.push({
      name,
      passed: false,
      detail: "the timed contact or cover events are missing",
    });
    return undefined;
  }
  const planned = humanWeaponDefenceClassify(plannedContact - set, set - read);
  const observed = humanWeaponDefenceClassify(stop - set, set - read);
  verdicts.push({
    name,
    passed: stop < read && planned === "fail" && observed === "fail",
    detail: `contact at ${stop.toFixed(3)} s, cover starts at ${read.toFixed(3)} s and sets at ${set.toFixed(3)} s; timing ${planned}, physical ${observed}`,
  });
  times.push(
    { time: 0.5, label: "Initial guard" },
    { time: read, label: "Cover starts" },
    { time: set, label: "Cover set" },
    { time: performance.end, label: "End" },
  );
  return { firstContact: stop, plannedContact, read, set, planned, observed };
}
