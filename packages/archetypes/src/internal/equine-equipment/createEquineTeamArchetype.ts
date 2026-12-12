import { AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import type { AutoMovieArchetypeEquineDraftPlan } from "../../animals/AutoMovieArchetypeEquineDraftPlan";
import type { AutoMovieArchetypeEquineTeamPlan } from "../../animals/AutoMovieArchetypeEquineTeamPlan";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { EquineTeamTrajectory } from "../equine-body-placement/EquineTeamTrajectory";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { admitRangeQuadrupedGaitArchetype } from "../quadruped-gait/admitRangeQuadrupedGaitArchetype";
import { admitQuadrupedRecord } from "../quadruped-placement/admitQuadrupedRecord";
import { EQUINE_HARNESS_ENDS } from "./EQUINE_HARNESS_ENDS";
import { EQUINE_HARNESS_SIDES } from "./EQUINE_HARNESS_SIDES";
import { EQUINE_TEAM_SAG_POINTS } from "./EQUINE_TEAM_SAG_POINTS";
import type { IEquineTraceGuideSpan } from "./IEquineTraceGuideSpan";
import { chestEquineHarness } from "./chestEquineHarness";
import { partEquineTeamArchetype } from "./partEquineTeamArchetype";
import { prepareEquineDraftLink } from "./prepareEquineDraftLink";
import { prepareSlackEquineHarness } from "./prepareSlackEquineHarness";

type IEquineTeam = AutoMovieArchetypeEquineTeamPlan.ITeam<
  AutoMovieArchetypeCart.Affordance,
  AutoMovieArchetypeCart.Dimension
>;

/**
 * A team of harnessed horses put to one pole vehicle: a pair, a tandem, a
 * four-in-hand, a six-up or a quadriga, each horse on its own ride in its own
 * place, the vehicle drawn by its pole head.
 */
export function createEquineTeamArchetype(
  horses: readonly AutoMovieArchetype<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  >[],
  vehicle: AutoMovieArchetype<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  >,
  params: AutoMovieArchetypeEquineTeamPlan.IParams,
): IAutoMovieResult<IEquineTeam, IAutoMovieArchetypeError, IEquineTeam | null> {
  function refuse(
    axis: string,
    value: unknown,
    reason: string,
    minimum: number | null = null,
  ): IAutoMovieArchetypeError {
    return createArchetypeError({
      kind: "parameter",
      archetype: "horse",
      axis,
      path: `$input.${axis}`,
      value,
      feasible:
        minimum === null
          ? null
          : { kind: "range", minimum, maximum: null, unit: "m" },
      reason,
      fix: "Put harnessed horses to a pole vehicle in a hitch whose turns their gait can follow.",
    });
  }
  const errors: IAutoMovieArchetypeError[] = [];
  for (const key of [
    "spacing",
    "length",
    "cruise",
    "rate",
    "trace",
  ] as const)
    if (params[key] <= 0) errors.push(refuse(key, params[key], "must be positive"));
  const layout: readonly AutoMovieArchetypeEquineTeamPlan.IPlace[] = places();
  if (horses.length !== layout.length)
    errors.push(refuse(
      "horses",
      horses.length,
      `a ${params.hitch} needs ${layout.length} horses`,
    ));
  const rigs: AutoMovieArchetypeEquine.IRig[] = horses.map(
    (
      horse: AutoMovieArchetype<
        AutoMovieArchetypeEquine.Affordance,
        AutoMovieArchetypeEquine.Dimension
      >,
      k: number,
    ): AutoMovieArchetypeEquine.IRig => {
      if (
        !horse.affordances.some(
          (a: IAutoMovieAffordance): boolean => a.id === "hitch",
        )
      )
        errors.push(refuse(
          `horses[${k}]`,
          horse.name,
          "the horse wears no driving harness",
        ));
      return rigEquineArchetype(horse.dimensions);
    },
  );
  if (errors.length !== 0) return { success: false, value: null, errors };
  const widest: number = Math.max(
    ...rigs.map(
      (rig: AutoMovieArchetypeEquine.IRig): number =>
        2 * rig.barrel.halfWidth,
    ),
  );
  if (params.spacing <= widest)
    errors.push(refuse(
      "spacing",
      params.spacing,
      "horses abreast would touch barrels",
      widest,
    ));
  const longest: number = Math.max(
    ...rigs.map(
      (rig: AutoMovieArchetypeEquine.IRig): number =>
        rig.nose.z - rig.buttock.z,
    ),
  );
  if (
    layout.some(
      (place: AutoMovieArchetypeEquineTeamPlan.IPlace): boolean =>
        place.ahead > 0,
    ) &&
    params.length <= longest
  )
    errors.push(refuse(
      "length",
      params.length,
      "a leader would stand on its wheeler",
      longest,
    ));

  // Each place's distance ahead of the pole head: the chest's front at the pole head, ranks `length` apart.
  const placed: AutoMovieArchetypeEquineTeamPlan.IPlace[] = layout.map(
    (
      place: AutoMovieArchetypeEquineTeamPlan.IPlace,
      k: number,
    ): AutoMovieArchetypeEquineTeamPlan.IPlace => ({
      ...place,
      ahead: place.ahead - chestEquineHarness(rigs[k]!, Math.PI / 2).z,
    }),
  );
  const first: (typeof params.legs)[number] | undefined = params.legs[0];
  const final: (typeof params.legs)[number] | undefined = params.legs.at(-1);
  const reach: number = Math.max(
    ...placed.map((place: AutoMovieArchetypeEquineTeamPlan.IPlace): number =>
      Math.abs(place.ahead),
    ),
  );
  if (
    first?.kind !== "straight" ||
    final?.kind !== "straight" ||
    first.length <= reach ||
    final.length <= reach
  )
    errors.push(refuse(
      "legs",
      params.legs.length,
      `the first and last legs must be straights longer than ${reach} m`,
    ));
  const warnings: IAutoMovieArchetypeError[] = [];
  turns(placed);
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };

  const rides: AutoMovieArchetypeRide.IRide<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  >[] = [];
  for (const [k, horse] of horses.entries()) {
    const planned = AutoMovieArchetypeQuadruped.ride(horse, EquineTeamTrajectory(params, placed[k]!), params.gait);
    warnings.push(...(planned.warnings ?? []));
    if (planned.success) rides.push(planned.value);
    else errors.push(...planned.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const plannedHead = AutoMovieArchetypeRide.along(
      new AutoMovieArchetypeBuilder<"hitch", never>({
        material: "steel",
        name: "team pole head",
        draw: new AutoMovieArchetypeDrawSession<never>(
          "teamPoleHead",
          {},
          undefined,
        ),
      })
        .box(
          "head",
          { x: 0.01, y: 0.01, z: 0.01 },
          {
            x: 0,
            y: horses[0]!.affordance("hitch").frame.translation.y,
            z: 0,
          },
        )
        .affordance({
          id: "hitch",
          kind: "hook",
          frame: AutoMovieArchetypeFrame.upright({
            x: 0,
            y: horses[0]!.affordance("hitch").frame.translation.y,
            z: 0,
          }),
          extent: null,
        })
        .build(1),
      EquineTeamTrajectory(params, { role: "wheeler", lateral: 0, ahead: 0 }),
    );
  const support = AutoMovieArchetypeCart.towing(vehicle);
  warnings.push(...(plannedHead.warnings ?? []), ...(support.warnings ?? []));
  if (!plannedHead.success) errors.push(...plannedHead.errors);
  if (!support.success) errors.push(...support.errors);
  if (!plannedHead.success || !support.success)
    return { success: false, value: null, errors, warnings };
  const head: AutoMovieArchetypeRide.IRide<"hitch", never> = plannedHead.value;
  const tow = AutoMovieArchetypeRide.towed(head, "hitch", vehicle, "coupling", { support: support.value });
  warnings.push(...(tow.warnings ?? []));
  let towed: NonNullable<typeof tow.value>;
  if (tow.success) towed = tow.value;
  else {
    if (tow.value === null) return { ...tow, value: null, warnings };
    towed = tow.value;
  }
  const duration: number = towed.duration;
  const brake: number = params.stop
    ? head.duration - params.cruise / params.rate
    : duration;
  const reined: boolean = vehicle.affordances.some(
    (a: IAutoMovieAffordance): boolean => a.id === "leftLineGrip",
  );
  // The fitted traces start at their own taut lengths. Sprung trace eyes take
  // up relative movement on their guides, as a sprung whiffletree does
  // (US982639A). These guides approximate its linkage with longitudinal
  // travel. Use the smallest actual draft half-width as the common authored
  // travel, keeping the guides on a shared crossmember at each rank.
  type Lay = ReturnType<typeof prepareSlackEquineHarness>;
  const firstCoupling: IAutoMovieTransform = towed.frame("coupling", 0);
  const guideTravel: number = Math.min(...rigs.map((rig) => rig.draft.x));
  const guides: Map<number, IEquineTraceGuideSpan> = new Map();
  const bars = placed.map((place, k) => {
    const horse = rides[k]!.at(0);
    return EQUINE_HARNESS_SIDES.flatMap(([side, sign]) => {
      const local: IAutoMovieVector3 = {
        x: place.lateral + sign * rigs[k]!.draft.x,
        y: 0,
        z: place.ahead < 0 ? -params.trace : 0,
      };
      const draft: IAutoMovieVector3 = partEquineTeamArchetype(horse, EQUINE_HARNESS_ENDS.draft[side]);
      const rest: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(firstCoupling, local);
      const length: number = AutoMovieEngineVector3.distance(draft, rest);
      if (length <= 0) {
        errors.push(refuse("trace", length, "the fitted trace has no length"));
        return [];
      }
      const lay: Lay = prepareSlackEquineHarness(
        length,
        EQUINE_TEAM_SAG_POINTS,
        AutoMovieEngineFilmTolerance.REFINEMENT,
      );
      const base: IAutoMovieVector3 = { ...local, z: local.z - guideTravel };
      const row = guides.get(base.z);
      // The crossmember includes the pole centre even when one guide is off-centre.
      if (row === undefined)
        guides.set(base.z, {
          minimum: Math.min(0, base.x),
          maximum: Math.max(0, base.x),
        });
      else {
        row.minimum = Math.min(row.minimum, base.x);
        row.maximum = Math.max(row.maximum, base.x);
      }
      return [{ side, local, base, lay, eye: prepareEquineDraftLink(length, guideTravel) }];
    });
  });
  if (errors.length !== 0)
    return {
      success: false,
      value: null,
      errors: tow.success ? errors : [...tow.errors, ...errors],
      warnings,
    };
  const crossmembers = [...guides].flatMap(([z, { minimum, maximum }]) =>
    minimum === maximum
      ? []
      : [[{ x: maximum, y: 0, z }, { x: minimum, y: 0, z }]],
  );

  const value: IEquineTeam = {
    duration,
    brake,
    places: placed,
    rides,
    vehicle: towed,
    at,
  };
  return { ...tow, value, warnings };

  /**
   * One displayed second.
   */
  function at(
    time: number,
  ): ReturnType<IEquineTeam["at"]> {
    const seconds: number = Math.min(time, duration);
    const stage: AutoMovieArchetypeEquineTeamPlan.Stage =
      params.stop && seconds >= brake ? "brake" : "pull";
    const samples: AutoMovieArchetypeRide.ISample<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    >[] = rides.map(
      (
        ride: AutoMovieArchetypeRide.IRide<
          AutoMovieArchetypeEquine.Affordance,
          AutoMovieArchetypeEquine.Dimension
        >,
      ): AutoMovieArchetypeRide.ISample<
        AutoMovieArchetypeEquine.Affordance,
        AutoMovieArchetypeEquine.Dimension
      > => ride.at(seconds),
    );
    const carried: AutoMovieArchetypeRide.ISample<
      AutoMovieArchetypeCart.Affordance,
      AutoMovieArchetypeCart.Dimension
    > = towed.at(seconds);
    const coupling: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
      carried.placement,
      carried.archetype.affordance("coupling").frame,
    );
    const forward: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(coupling, "z");
    const release: number = stage === "pull"
      ? 0
      : Math.min(1, (seconds - brake) / (head.duration - brake));
    const springReturn: number = release * release * (3 - 2 * release);
    const lines: AutoMovieArchetypeRide.ILineState[] = [];
    const errors: AutoMovieArchetypeEquineDraftPlan.ITraceError[] = [];
    const warnings: AutoMovieArchetypeEquineDraftPlan.ITraceError[] = [];
    const hands = reined
      ? EQUINE_HARNESS_SIDES.map(([side]) => [
          side,
          AutoMovieArchetypeFrame.compose(
            carried.placement,
            carried.archetype.affordance(`${side}LineGrip`).frame,
          ).translation,
        ] as const)
      : [];
    placed.forEach(
      (place: AutoMovieArchetypeEquineTeamPlan.IPlace, k: number): void => {
        const sample: AutoMovieArchetypeRide.ISample<
          AutoMovieArchetypeEquine.Affordance,
          AutoMovieArchetypeEquine.Dimension
        > = samples[k]!;
        for (const { side, local, base, lay, eye } of bars[k]!) {
          const from: IAutoMovieVector3 = partEquineTeamArchetype(
            sample,
            EQUINE_HARNESS_ENDS.draft[side],
          );
          const rest: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(coupling, local);
          const id: string = `trace-${k}-${side}`;
          const moved = eye(from, rest, forward, springReturn);
          warnings.push(...(moved.warnings ?? []).map(locate));
          if (!moved.success) {
            errors.push(...moved.errors.map(locate));
            continue;
          }
          const to: IAutoMovieVector3 = moved.value;
          const posed = lay(from, to);
          warnings.push(...(posed.warnings ?? []).map(locate));
          if (posed.success) lines.push({ id, radius: AutoMovieArchetypeCart.TRACE, points: posed.value });
          else errors.push(...posed.errors.map(locate));
          const rear: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(coupling, base);
          if (AutoMovieEngineVector3.distance(rear, to) > 0)
            lines.push({
              id: `draft-link-${k}-${side}`,
              radius: AutoMovieArchetypeCart.TRACE,
              points: [rear, to],
            });

          function locate(finding: AutoMovieArchetypeEquineDraftPlan.ITraceError): AutoMovieArchetypeEquineDraftPlan.ITraceError {
            return { ...finding, location: { filmTime: seconds, subject: id, ...finding.location } };
          }
        }
        if (
          place.role === "wheeler" &&
          place.lateral !== 0 &&
          Math.abs(place.lateral) < params.spacing
        )
          lines.push({
            id: `pole-strap-${k}`,
            radius: AutoMovieArchetypeCart.TRACE,
            points: [
              partEquineTeamArchetype(
                sample,
                EQUINE_HARNESS_ENDS.draft[
                  place.lateral > 0 ? "right" : "left"
                ],
              ),
              coupling.translation,
            ],
          });

        // The reins from each bit ring to the box driver's hand on its side.
        for (const [side, hand] of hands)
          lines.push({
            id: `rein-${k}-${side}`,
            radius: AutoMovieArchetypeCart.LINE / 2,
            points: [
              partEquineTeamArchetype(sample, EQUINE_HARNESS_ENDS.bit[side]),
              { ...hand },
            ],
          });
      },
    );
    for (const [guide, ends] of crossmembers.entries())
      lines.push({
        id: `draft-crossmember-${guide}`,
        radius: 2 * AutoMovieArchetypeCart.TRACE,
        points: ends.map((end) => AutoMovieArchetypeFrame.point(coupling, end)),
      });
    const value: ReturnType<IEquineTeam["at"]>["value"] = {
      stage,
      horses: samples,
      breeching: placed.map(
        (place: AutoMovieArchetypeEquineTeamPlan.IPlace): boolean =>
          stage === "brake" && place.role === "wheeler",
      ),
      vehicle: carried.archetype,
      placement: carried.placement,
      lines,
    };
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value, errors, warnings };
  }

  /**
   * The hitch's places before their chest offsets: role, lateral offset and
   * rank distance.
   */
  function places(): AutoMovieArchetypeEquineTeamPlan.IPlace[] {
    const half: number = params.spacing / 2;
    function pair(
      role: AutoMovieArchetypeEquineTeamPlan.Role,
      ahead: number,
    ): AutoMovieArchetypeEquineTeamPlan.IPlace[] {
      return [
        { role, lateral: half, ahead },
        { role, lateral: -half, ahead },
      ];
    }
    switch (params.hitch) {
      case "pair":
        return pair("wheeler", 0);
      case "tandem":
        return [
          { role: "wheeler", lateral: 0, ahead: 0 },
          { role: "leader", lateral: 0, ahead: params.length },
        ];
      case "fourInHand":
        return [...pair("wheeler", 0), ...pair("leader", params.length)];
      case "sixUp":
        return [
          ...pair("wheeler", 0),
          ...pair("leader", params.length),
          ...pair("leader", 2 * params.length),
        ];
      case "quadriga":
        return [
          ...pair("wheeler", 0),
          { role: "leader", lateral: 3 * half, ahead: 0 },
          { role: "leader", lateral: -3 * half, ahead: 0 },
        ];
    }
  }

  /**
   * Refuse a turn whose inside or outside horse would leave its gait's declared
   * speeds, naming the least radius.
   */
  function turns(
    layout: readonly AutoMovieArchetypeEquineTeamPlan.IPlace[],
  ): void {
    let least: number = 0;
    layout.forEach(
      (place: AutoMovieArchetypeEquineTeamPlan.IPlace, k: number): void => {
        const record: ReturnType<typeof admitQuadrupedRecord> = admitQuadrupedRecord(horses[k]!);
        if (!record.success) {
          errors.push(...record.errors);
          return;
        }
        const measured: ReturnType<typeof admitRangeQuadrupedGaitArchetype> = admitRangeQuadrupedGaitArchetype(
          record.value.species,
          params.gait,
          horses[k]!.dimensions.withersHeight!,
        );
        warnings.push(...(measured.warnings ?? []));
        if (!measured.success) {
          errors.push(...measured.errors);
          return;
        }
        const range: typeof measured.value = measured.value;
        const d: number = Math.abs(place.lateral);
        const inner: number =
          params.cruise > range.minimum
            ? (d * params.cruise) / (params.cruise - range.minimum)
            : Infinity;
        const outer: number =
          range.maximum > params.cruise
            ? (d * params.cruise) / (range.maximum - params.cruise)
            : Infinity;
        least = Math.max(least, d === 0 ? 0 : Math.max(inner, outer));
      },
    );
    params.legs.forEach(
      (leg: (typeof params.legs)[number], k: number): void => {
        if (leg.kind === "turn" && leg.radius < least)
          errors.push(refuse(
            `legs[${k}].radius`,
            leg.radius,
            "a team horse would leave its gait's speeds in this turn",
            least,
          ));
      },
    );
  }
}
