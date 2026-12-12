import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefenceOutcome,
  IAutoMovieMotionHumanDefend,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import {
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanReach,
} from "../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanTrunk,
} from "../../authoring/AutoMovieMotionHumanTrunk";
import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import {
  AutoMovieMotionHumanWeapon,
} from "../../authoring/AutoMovieMotionHumanWeapon";
import { DEFEND_FORM } from "./DEFEND_FORM";
import { STRIKING_RANGES } from "./STRIKING_RANGES";
import { readStrikeParams } from "./readStrikeParams";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** The instants of a defence, in the order its timing puts them. */
type Instant = "wait" | "read" | "set" | "contact" | "release";

/**
 * The actions that may cut a defence once its strike's contact has passed:
 * the next defence of a combination and the striking families' counters.
 */
const DEFEND_CUTS: readonly string[] = [
  "defend",
  "punch",
  "kick",
  "knee",
  "closeStrike",
  "footStrike",
];

/** The head's regions, which a cover meets with the gloves. */
const HEAD: ReadonlySet<AutoMovieHumanoidRegion> = new Set<AutoMovieHumanoidRegion>(
  [
    "crown",
    "forehead",
    "face",
    "noseBridge",
    "nose",
    "mouth",
    "chin",
    "jawLeft",
    "jawRight",
    "cheekLeft",
    "cheekRight",
    "templeLeft",
    "templeRight",
    "earLeft",
    "earRight",
    "headBack",
  ],
);

/**
 * Prepares a defence against one placed strike: its timing decided by
 * `AutoMovieMotionHumanWeapon.defend` from the strike's launch, contact and
 * telegraph, its geometry by the kind on the defender's own struck region.
 */
export function prepareHumanStrikeDefend(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDefend.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const p: IAutoMovieMotionHumanDefend.IParams = context.params;
  const placed = context.action(p.against);
  if (!placed.success) return placed;
  const strike = placed.value;
  const at: IAutoMovieMotionTarget | undefined = (
    strike.params as { at?: IAutoMovieMotionTarget }
  ).at;
  if (at?.kind !== "person" || at.subject !== context.subject)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "parameter",
      axis: "against",
      value: p.against,
      reason: "a defence answers a strike aimed at a region of the defender's own body",
      fix: "name the anchor of a strike whose target is this performer",
    })] };
  const telegraph: number | undefined = telegraphOf(strike);
  if (telegraph === undefined)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "parameter",
      axis: "against",
      value: strike.name,
      feasible: {
        kind: "alternatives",
        values: ["punch", "kick", "knee", "closeStrike", "footStrike"],
      },
      reason: `a ${strike.name} is not a strike a defence reads`,
      fix: "name the anchor of a punch, kick, knee or close strike",
    })] };
  // The strike's contact on its own clock: the event its decisive instant
  // names, a feint's shown point, or its contact.
  const local: number | undefined = (
    strike.motion.events.find(
      (event) =>
        event.name === "contact" ||
        event.name === "shown" ||
        event.name === "passed",
    ) ??
    strike.motion.events.find((event) => event.name === strike.motion.decisive)
  )?.time;
  if (local === undefined)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "parameter",
      axis: "against",
      value: p.against,
      reason: "the strike names no contact to defend against",
      fix: "name the anchor of a strike that lands, misses or is shown",
    })] };
  const movement: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, {
      range: STRIKING_RANGES.defendMovement,
    });
  const judged: ReturnType<typeof AutoMovieMotionHumanWeapon.defend> =
    AutoMovieMotionHumanWeapon.defend(context, {
      attack: {
        launch: strike.offset,
        hit: strike.offset + local,
        telegraph,
      },
      movement: movement.value,
      ...(p.outcome === undefined ? {} : { forced: p.outcome }),
      // The defender is free from the defence's own opening: still busy
      // before it, the defence starts there and is late or fails.
      earliest: context.offset,
    });
  if (!judged.success) return withContactWarnings(judged, placed);
  const decision: IAutoMovieMotionHumanDefenceOutcome.IDecision = judged.value;
  // The defence's instants on its own clock: it reads at its start, is set
  // one movement later, meets the contact, and holds one movement past the
  // later of the set and the contact.
  const read: number = decision.start - context.offset;
  const set: number = read + movement.value;
  const contact: number = decision.hit - context.offset;
  if (contact < 0)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "parameter",
      axis: "against",
      value: context.offset,
      feasible: {
        kind: "range",
        minimum: null,
        maximum: decision.hit,
        unit: "s",
      },
      reason: `the strike's contact at ${decision.hit.toFixed(3)} s comes before the defence opens at ${context.offset.toFixed(3)} s`,
      fix: "open the defence before the strike's contact, at its launch",
    }, decision.hit)] };
  const release: number = Math.max(set, contact) + movement.value;
  const marks: [Instant, number][] = (
    [
      ["read", read],
      ["set", set],
      ["contact", contact],
    ] as [Instant, number][]
  ).sort((x, y) => x[1] - y[1]);
  const recovery: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.punchRecovery,
  }).value;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant, "recovered">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "wait" as Instant, length: read, still: true, event: false },
      ...marks.map(([name, time], i) => ({
        name,
        length: (marks[i + 1]?.[1] ?? release) - time,
        fixed: true,
      })),
      { name: "release" as Instant, length: recovery },
    ],
    names: { end: "recovered" },
  });
  if (!timing.success) return withContactWarnings(timing, placed, judged);
  const phases: typeof timing.value = timing.value;

  // The struck side: the region's own, or the side the attacking limb comes
  // in on, facing it (an attacker's right lands on the defender's left).
  const region: AutoMovieHumanoidRegion = at.region;
  const lateral: AutoMovieHumanSide | undefined = sideOf(region);
  const weapon: string | undefined = strike.motion.weapons[0]?.bone;
  const incoming: AutoMovieHumanSide | undefined =
    weapon === undefined
      ? undefined
      : weapon.startsWith("left")
        ? "right"
        : weapon.startsWith("right")
          ? "left"
          : undefined;
  const attacked: AutoMovieHumanSide = lateral ?? incoming ?? "left";
  const m = context.body.measure;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  function own(target: AutoMovieHumanoidRegion): IAutoMovieMotionFrameTarget {
    return { type: "site", site: target };
  }
  // The limbs the defence moves into the strike's line, each offered to the
  // contact resolution from the read until the release so it holds where it
  // meets the attacker rather than passing through the fist or the shin.
  const limbs: ("leftArm" | "rightArm" | "leftLeg" | "rightLeg")[] = [];
  function arm(
    side: AutoMovieHumanSide,
    effector: IAutoMovieMotionHumanEffector,
    target: IAutoMovieMotionFrameTarget,
  ): ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> {
    limbs.push(`${side}Arm`);
    return AutoMovieMotionHumanReach.arm(context, {
      phases,
      side,
      stages: [
        {
          type: "goal",
          goal: { effector, target, align: "contact", track: "live" },
          start: "set",
          end: "release",
        },
      ],
      start: "read",
      back: "end",
    });
  }
  function lean(azimuth: number, angle: number): ReturnType<typeof AutoMovieMotionHumanTrunk.lean<Instant>> {
    return AutoMovieMotionHumanTrunk.lean(context, {
      phases,
      toward: { type: "heading", azimuth },
      angle,
      share: azimuth === 0 ? "rhythm" : "hips",
      start: "read",
      end: "end",
      rise: movement.value,
      fall: recovery,
    });
  }
  // The head's height over the hips, about which a slip, roll or sway tilts.
  const lever: number = m.headHeight - m.hipHeight;
  // A slip or sway clears the head's radius, the fist's and the margin.
  const clear: number = Math.asin(
    Math.min(1, (m.headRadius + m.handBreadth / 2 + DEFEND_FORM.slipMargin) / lever),
  ) * (180 / Math.PI);
  const ribs = (side: AutoMovieHumanSide): AutoMovieHumanoidRegion =>
    side === "left" ? "ribsLeft" : "ribsRight";
  const parts: Parameters<typeof AutoMovieMotionHumanAuthoring.prepareResult>[1]["parts"] = (():
    Parameters<typeof AutoMovieMotionHumanAuthoring.prepareResult>[1]["parts"] => {
    switch (p.kind) {
      case "cover":
        // The glove's back over the attacked head region, the palm toward the
        // line, both gloves for a central one; a body region is covered by
        // the elbow dropped over it.
        return HEAD.has(region)
          ? lateral === undefined
            ? (["left", "right"] as const).map((side) =>
                arm(
                  side,
                  { type: "hand", side, surface: "handBack" },
                  own(side === "left" ? "cheekLeft" : "cheekRight"),
                ),
              )
            : [arm(lateral, { type: "hand", side: lateral, surface: "handBack" }, own(region))]
          : [
              arm(
                attacked,
                { type: "elbow", side: attacked },
                own(lateral === undefined ? ribs(attacked) : region),
              ),
            ];
      case "elbowBlock":
        return [
          arm(
            attacked,
            { type: "elbow", side: attacked },
            own(HEAD.has(region) || lateral === undefined ? ribs(attacked) : region),
          ),
        ];
      case "highBlock":
        return [
          arm(
            attacked,
            { type: "forearm", side: attacked, at: DEFEND_FORM.blockAt },
            own(attacked === "left" ? "templeLeft" : "templeRight"),
          ),
        ];
      case "parry": {
        // The glove on the incoming side meets the fist a forearm ahead of
        // the region, on its outward normal.
        const side: AutoMovieHumanSide = incoming ?? attacked;
        return [
          arm(side, { type: "hand", side, surface: "palm" }, {
            type: "offset",
            of: own(region),
            transform: {
              position: { x: 0, y: DEFEND_FORM.parryAt * m.forearm, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          }),
        ];
      }
      case "slip":
        // Toward the attacked side, outside the incoming arm.
        return [lean(attacked === "left" ? 90 : -90, clear)];
      case "sway":
        return [lean(180, clear)];
      case "roll":
        // Forward until the head drops by two of its radii.
        return [
          lean(
            0,
            Math.acos(Math.max(-1, 1 - (2 * m.headRadius) / lever)) * (180 / Math.PI),
          ),
        ];
      case "check": {
        // The attacked side's knee up and out, the shin turned into the kick:
        // the knee a thigh's length from its hip joint, level with it, the
        // shank hanging under it at the check's fold. The root is the rig
        // origin on the floor, so the joint's rest place over it lifts the
        // goal.
        limbs.push(`${attacked}Leg`);
        const out: number = (DEFEND_FORM.checkOut * Math.PI) / 180;
        return [
          AutoMovieMotionHumanReach.leg(context, {
            phases,
            side: attacked,
            stages: [
              {
                type: "goal",
                goal: {
                  effector: { type: "knee", side: attacked },
                  target: {
                    type: "offset",
                    of: { type: "root" },
                    transform: {
                      position: AutoMovieEngineVector3.add(
                        context.body.rest[
                          attacked === "left"
                            ? AutoMovieEngineBoneIndex.leftUpperLeg
                            : AutoMovieEngineBoneIndex.rightUpperLeg
                        ]!,
                        {
                          x: (attacked === "left" ? 1 : -1) * Math.sin(out) * m.thigh,
                          y: 0,
                          z: Math.cos(out) * m.thigh,
                        },
                      ),
                      rotation: { x: 0, y: 0, z: 0, w: 1 },
                    },
                  },
                  track: "live",
                },
                start: "set",
                end: "release",
              },
            ],
            fold: DEFEND_FORM.checkFold,
            start: "read",
            back: "end",
          }),
        ];
      }
    }
  })();
  const offers: ReturnType<typeof AutoMovieMotionHumanWeapon.offer>[] = limbs.map((limb: typeof limbs[number]): ReturnType<typeof AutoMovieMotionHumanWeapon.offer> =>
    AutoMovieMotionHumanWeapon.offer(context, {
      phases,
      weapon: { type: "limb", limb },
      start: "read",
      end: "release",
    }),
  );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // Once the strike's contact has passed, the next defence of a combination
    // or a counter takes over from the hold or the return to the guard.
    interrupts: defineHumanCuts({
      rows: DEFEND_CUTS.map((target: string) => ({
        target,
        window: { start: "contact", end: 1 },
        blend: 0.1,
      })),
    }),
    family: "defend",
    phases,
    base,
    parts: [...parts, ...offers],
    decisive: "set",
  }), placed, judged, timing);
}

/** A region's own side; none for a central region. */
function sideOf(region: AutoMovieHumanoidRegion): AutoMovieHumanSide | undefined {
  return region.endsWith("Left")
    ? "left"
    : region.endsWith("Right")
      ? "right"
      : undefined;
}

/**
 * How much of a strike its preparation shows (`IAutoMovieMotionHumanDefend`):
 * a round kick 1, any other kick or close strike 0.8, a lead straight 0.4, any
 * other punch 0.6; none for an action that is no strike. A named row (a jab, a
 * teep) reads the technique and the hand it fixes.
 */
function telegraphOf(strike: IAutoMovieMotionHumanPlacedAction): number | undefined {
  return TELEGRAPHS[strike.family]?.(
    readStrikeParams(strike) as { technique?: string; hand?: string },
  );
}

/** Each struck family's telegraph from its technique and hand. */
const TELEGRAPHS: Partial<
  Record<
    IAutoMovieMotionHumanPlacedAction["family"],
    (params: { technique?: string; hand?: string }) => number
  >
> = {
  kick: (params) => (params.technique === "round" ? 1 : 0.8),
  knee: () => 0.8,
  closeStrike: () => 0.8,
  footStrike: () => 0.8,
  punch: (params) =>
    params.technique === "straight" && params.hand !== "rear" ? 0.4 : 0.6,
};
