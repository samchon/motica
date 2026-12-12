import {
  AutoMovieEngineSoftBody,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformanceSoft,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieSoftAnchor,
  IAutoMovieSoftBodyBoundarySample,
  IAutoMovieSoftBodyObserver,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ICuffHandoff } from "../../human-performance-reading/prepare-human-performance-cuff-handoff/ICuffHandoff";
import { uniqueHumanPerformanceSoftHands as hands } from "../../human-performance-reading/uniqueHumanPerformanceSoftHands";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { readHumanSoftHeldAnchors } from "../../soft-prop-display/readHumanSoftHeldAnchors";
import type { HumanSoftBoundaryBoneReader } from "../HumanSoftBoundaryBoneReader";
import type { IHumanSoftGripAnchor } from "../IHumanSoftGripAnchor";
import { createHumanSoftBoundaryRest } from "../createHumanSoftBoundaryRest";
import { prepareHumanPerformanceSoftBoundary } from "../prepareHumanPerformanceSoftBoundary";
import { prepareHumanSoftBoundarySeed } from "../prepareHumanSoftBoundarySeed";
import { prepareHumanSoftGripOwners } from "../prepareHumanSoftGripOwners";
import type { ISimulated } from "./ISimulated";
import type { ISoftSettlement } from "./ISoftSettlement";

/** Bind each grip against the settled prefix that precedes its close. */
export function prepareSettlement(
  state: IHumanPerformanceState,
  seed: IAutoMovieMotionHumanProp.ISoftDomain,
  authored: ReadonlySet<number>,
  bones: HumanSoftBoundaryBoneReader,
  dt: number,
  spans: NonNullable<ReturnType<typeof prepareHumanSoftBoundarySeed>["value"]>["spans"],
  windows: readonly IAutoMovieMotionHumanPerformanceState.IGrip[],
  handoff: ICuffHandoff | undefined,
): ISoftSettlement {
  const prepareBoundary: ReturnType<typeof prepareHumanPerformanceSoftBoundary> =
    prepareHumanPerformanceSoftBoundary(state, seed, bones, dt, spans, handoff);
  const grips: ReturnType<typeof prepareHumanSoftGripOwners> =
    prepareHumanSoftGripOwners(windows);
  const gripped: Set<number> = new Set();
  const possible: readonly IAutoMovieMotionHumanPerformanceSoft.IHand[] = hands([
    ...windows.map(
      ({ subject, side }): IAutoMovieMotionHumanPerformanceSoft.IHand => ({
        person: subject,
        side,
      }),
    ),
    ...readHumanSoftHeldAnchors(seed),
  ]);
  const handSlots: Record<AutoMovieHumanSide, Map<string, number>> = {
    left: new Map(),
    right: new Map(),
  };
  for (const [index, { person, side }] of possible.entries())
    handSlots[side].set(person, index);
  let domain: IAutoMovieMotionHumanProp.ISoftDomain = seed;
  let held: readonly IAutoMovieMotionHumanPerformanceSoft.IHandAnchor[] =
    readHumanSoftHeldAnchors(domain);
  // The declared anchors bind once per declaration epoch: at preparation and
  // again only when a grip replaces an authored pin (MuJoCo keeps the model
  // apart from its saved integration state, engine_support.c mj_getState).
  let bound: ReturnType<typeof prepareBoundary> = prepareBoundary(
    domain.anchors,
  );
  let begin: ReturnType<typeof AutoMovieEngineSoftBody.prepareStepSoftBodyWithBoundaries> =
    AutoMovieEngineSoftBody.prepareStepSoftBodyWithBoundaries(domain);
  let run: AutoMovieEngineSoftBody.ISoftBodyBoundaryIntegration | undefined;
  let initial: IAutoMovieSoftBodyBoundarySample | undefined;
  const steps: Float64Array[] = [];
  const loads: (IAutoMovieVector3 | undefined)[][] = [[]];

  function restart(): void {
    run = undefined;
    initial = undefined;
    steps.length = 0;
    loads.length = 1;
  }

  function advance(target: number, keepPrevious: boolean): void {
    if (target < steps.length - 1) restart();
    if (target < steps.length) return;
    const boundary: ReturnType<typeof prepareBoundary> = bound;
    if (initial === undefined) {
      initial = boundary(
        0,
        grips.at(0),
      );
      steps.push(
        new Float64Array(createHumanSoftBoundaryRest(domain, initial)),
      );
    }
    if (target === 0) return;
    run ??= begin(initial);
    let active: readonly IHumanSoftGripAnchor[] = [];
    const observer: IAutoMovieSoftBodyObserver = {
      step: (
        index: number,
        positions: Float64Array<ArrayBufferLike>,
        _velocities: Float64Array<ArrayBufferLike>,
        borne: readonly (IAutoMovieVector3 | undefined)[],
      ): void => {
        steps.push(new Float64Array(positions));
        const row: (IAutoMovieVector3 | undefined)[] = new Array<
          IAutoMovieVector3 | undefined
        >(possible.length).fill(undefined);
        for (const { particle, person, side } of [...active, ...held]) {
          if (handoff !== undefined && index >= handoff.step && handoff.targets.has(particle))
            continue;
          const force: IAutoMovieVector3 | undefined = borne[particle];
          if (force === undefined) continue;
          const slot: number = handSlots[side].get(person)!;
          const before: IAutoMovieVector3 | undefined = row[slot];
          row[slot] =
            before === undefined ? force : AutoMovieEngineVector3.add(before, force);
        }
        loads.push(row);
      },
    };
    while (run.step < target) {
      const next: number = run.step + 1;
      active = grips.at(next * dt);
      run.advance(
        boundary(next, active),
        observer,
        keepPrevious && next === target,
      );
    }
  }

  return {
    at: (step: number): Float64Array => {
      advance(step, true);
      return steps[step]!;
    },
    hold: (grip: IHumanSoftGripAnchor): void => {
      const particle: number = grip.particle;
      const replacing: boolean = authored.has(particle) && !gripped.has(particle);
      gripped.add(particle);
      grips.add(grip);
      if (replacing) {
        // A replaced authored anchor changes the rest and every prior boundary.
        domain = {
          ...domain,
          anchors: domain.anchors.filter(
            (anchor: IAutoMovieSoftAnchor): boolean => anchor.particle !== particle,
          ),
        };
        held = readHumanSoftHeldAnchors(domain);
        bound = prepareBoundary(domain.anchors);
        begin = AutoMovieEngineSoftBody.prepareStepSoftBodyWithBoundaries(domain);
        restart();
        return;
      }
      const time: number = (steps.length - 1) * dt;
      if (grip.start <= time && time < grip.end) {
        if (run === undefined) restart();
        else {
          // Rounding can put a close at an already observed step. Re-solve
          // that step with the new owner before the next observation.
          run.rewind();
          steps.pop();
          loads.pop();
        }
      }
    },
    finish: (step: number): ISimulated => {
      advance(step, false);
      const bearing: readonly IAutoMovieMotionHumanPerformanceSoft.IHand[] = hands([
        ...grips.entries,
        ...held,
      ]);
      const indices: number[] = bearing.map(
        ({ person, side }): number => handSlots[side].get(person)!,
      );
      for (let k: number = 1; k < loads.length; ++k) {
        const before: (IAutoMovieVector3 | undefined)[] = loads[k]!;
        loads[k] = indices.map(
          (index: number): IAutoMovieVector3 | undefined => before[index],
        );
      }
      return { hands: bearing, steps, loads };
    },
  };
}
