import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryFeasibleProblem,
  IAutoMovieRecoveryFeasibleTrials,
  IAutoMovieRecoveryFeasibleTrialSelection,
  IAutoMovieRecoverySqpArc,
} from "@automovie/interface";

import { selectRecoveryFeasibleTrial } from "./selectRecoveryFeasibleTrial";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("selectRecoveryFeasibleTrial", (): void => {
  test("retains actual trial ordering, cost, increments and qualification", (): void => {
    interface IRecoveryFeasibleTrialObservation {
      /** One selected or explicitly unaccepted state from the source selector. */
      selected: IAutoMovieRecoveryFeasibleTrialSelection<number>;

      /** Mutually exclusive actual paths and outcomes. */
      trials: IAutoMovieRecoveryFeasibleTrials;

      /** Actual evaluated states, including failures and qualified unselected ones. */
      states: number[];

      /** Checkpoints reached immediately before actual evaluations. */
      checkpoints: number;

      /** Source work charges, without measuring host latency. */
      work: number;

      /** Actual requests to the one-use authored curvature action. */
      corrections: number;

      /** Exact arrays borrowed by retractions, retained only by this bounded resident test. */
      increments: (readonly number[])[];

      /** Original baseline and accelerated input directions stayed unchanged. */
      directionsUnchanged: boolean;
    }

    const marker: Error = new Error("actual-candidate-core");
    function run(
      baseline: number,
      mixed: number | null,
      correction: number | null,
      remaining: number,
      mode: string = "ordinary",
      scale: number = 1,
    ): IRecoveryFeasibleTrialObservation {
      const states: number[] = [];
      const increments: (readonly number[])[] = [];
      const baselineVector: number[] = [baseline];
      let checkpoints: number = 0,
        work: number = 0,
        corrections: number = 0,
        retractions: number = 0;
      const trials: IAutoMovieRecoveryFeasibleTrials = {
        baseline: 0,
        nominal: 0,
        numerical: 0,
        corrected: 0,
        half: 0,
        qualifiedUnselected: 0,
        infeasible: 0,
        nondecreasing: 0,
        armijo: 0,
        lastFailure: null,
        work: 0,
      };
      function costAt(x: number): number {
        return (
          scale * x * x +
          (mode === "half-armijo"
            ? (((15 / 16 - 1e-4) * 256) / 81) * (x - 1) ** 2 * (x + 0.5) ** 2
            : 0)
        );
      }
      const problem: IAutoMovieRecoveryFeasibleProblem<number> = {
        initial: 1,
        evaluate: (x: number): number | null => {
          states.push(x);
          if (mode === "evaluate-throw" && states.length === 2) throw marker;
          if (
            (mode === "negative-gate" && x < 0) ||
            (mode === "half-gate" && x > 0.5 && x < 0.75)
          )
            return null;
          return costAt(x);
        },
        linearize: (): never => {
          throw new Error("selector must reuse the caller's current model");
        },
        retract: (x: number, step: readonly number[]): ReturnType<IAutoMovieRecoveryFeasibleProblem<number>["retract"]> => {
          increments.push(step);
          retractions++;
          if (mode === "retract-throw" && retractions === 2) throw marker;
          return { success: true, value: x + step[0] };
        },
        constraintValues: (): number[] | null => {
          if (mode === "measure-throw") throw marker;
          return mode === "unsupported" ? null : [0];
        },
      };
      const arc: IAutoMovieRecoverySqpArc | null =
        mixed === null
          ? null
          : {
              step: [mixed],
              sqpStep: null,
              multipliers: [],
              selected: [1],
              correct:
                correction === null
                  ? null
                  : (): number[] => {
                      if (++corrections > 1)
                        throw new Error(
                          "one curvature action per model required",
                        );
                      return [correction!];
                    },
              report: {
                qualified: true,
                reason: "authored-selection-only",
                selectedRows: 1,
                coordinates: 1,
                designRatio: 1,
                maximumViolation: 0,
                equalityResidual: 0,
                stationarityResidual: 0,
                stationarityScale: 1,
                mixWeight: 0.5,
                equalityBeforeRefinement: 0,
                refinementAttempted: false,
                nominalMixWeight: 0.5,
                numericalMixAttempted: false,
                numericalMixSupported: false,
                correctionAttempted: false,
                correctionSupported: false,
                correctionTightening: null,
                correctionFailure: null,
                work: 0,
              },
            };
      const directionsBefore: string = JSON.stringify({
        baselineVector,
        mixed: arc?.step,
      });
      const selected: IAutoMovieRecoveryFeasibleTrialSelection<number> =
        requireRecoveryValue(selectRecoveryFeasibleTrial(
          problem,
          1,
          costAt(1),
          baselineVector,
          2 * scale * baseline,
          arc,
          mixed === null ? 0 : 2 * scale * mixed,
          remaining,
          trials,
          (): undefined => {
            if (++checkpoints === 2 && mode === "checkpoint-throw") throw marker;
          },
          (amount: number): undefined => {
            if (mode === "charge-throw" && work > 256) throw marker;
            work += amount;
          },
        ));
      return {
        selected,
        trials,
        states,
        checkpoints,
        work,
        corrections,
        increments,
        directionsUnchanged:
          directionsBefore ===
          JSON.stringify({ baselineVector, mixed: arc?.step }),
      };
    }
    const observations: IRecoveryFeasibleTrialObservation[] = [];
    const checks: boolean[] = [];
    for (let remaining: number = 1; remaining <= 4; remaining++) {
      const row: IRecoveryFeasibleTrialObservation = run(
        -0.5,
        -2,
        0.5,
        remaining,
      );
      observations.push(row);
      checks.push(
        row.selected.accepted &&
          row.selected.iterations === remaining &&
          row.selected.state === (remaining < 4 ? 0.5 : 0.125) &&
          row.corrections === (remaining < 3 ? 0 : 1) &&
          row.trials.qualifiedUnselected === Math.max(0, remaining - 2) &&
          row.trials.nondecreasing === (remaining < 2 ? 0 : 1),
      );
    }
    const overshoot: IRecoveryFeasibleTrialObservation = run(
      -0.25,
      -1.5,
      null,
      3,
      "ordinary",
      0.75,
    );
    const full: IRecoveryFeasibleTrialObservation = run(
      -0.25,
      -1,
      null,
      3,
      "ordinary",
      0.5,
    );
    const tie: IRecoveryFeasibleTrialObservation = run(-0.5, -1.5, null, 2);
    const gate: IRecoveryFeasibleTrialObservation = run(
      -0.5,
      -1.25,
      null,
      3,
      "negative-gate",
    );
    const armijo: IRecoveryFeasibleTrialObservation = run(
      -1e-6,
      -1.9999,
      null,
      2,
    );
    const halfGate: IRecoveryFeasibleTrialObservation = run(
      -0.5,
      -0.75,
      0.5,
      3,
      "half-gate",
    );
    const halfArmijo: IRecoveryFeasibleTrialObservation = run(
      -0.5,
      -1.5,
      0.5,
      3,
      "half-armijo",
    );
    const fallback: IRecoveryFeasibleTrialObservation = run(-4, -5, 0.1, 5);
    const unsupported: IRecoveryFeasibleTrialObservation = run(
      -0.5,
      -2,
      0.5,
      4,
      "unsupported",
    );
    const unsupportedFallback: IRecoveryFeasibleTrialObservation = run(
      -4,
      -5,
      0.1,
      4,
      "unsupported",
    );
    const baseline: IRecoveryFeasibleTrialObservation = run(-0.5, null, null, 1);
    observations.push(
      overshoot,
      full,
      tie,
      gate,
      armijo,
      halfGate,
      halfArmijo,
      fallback,
      unsupported,
      unsupportedFallback,
      baseline,
    );
    checks.push(
      overshoot.selected.state === 0.25 &&
        overshoot.selected.cost === 3 / 64 &&
        overshoot.trials.half === 1 &&
        full.selected.state === 0 &&
        full.selected.cost === 0 &&
        full.trials.qualifiedUnselected === 2 &&
        tie.selected.state === 0.5 &&
        tie.trials.qualifiedUnselected === 1 &&
        gate.selected.state === 0.5 &&
        gate.trials.infeasible === 1 &&
        gate.trials.half === 0 &&
        armijo.selected.state === 1 - 1e-6 &&
        armijo.trials.armijo === 1 &&
        halfGate.selected.state === 0.25 &&
        halfGate.trials.infeasible === 1 &&
        halfGate.corrections === 0 &&
        halfArmijo.selected.state === -0.5 &&
        halfArmijo.trials.armijo === 1 &&
        halfArmijo.corrections === 0 &&
        fallback.selected.state === 0 &&
        fallback.selected.iterations === 5 &&
        fallback.trials.baseline === 3 &&
        fallback.trials.nondecreasing === 4 &&
        fallback.corrections === 1 &&
        unsupported.selected.state === 0.5 &&
        unsupported.corrections === 0 &&
        unsupported.trials.half === 0 &&
        unsupportedFallback.selected.state === 0 &&
        unsupportedFallback.selected.iterations === 4 &&
        unsupportedFallback.corrections === 0 &&
        baseline.selected.state === 0.5 &&
        baseline.selected.iterations === 1,
    );
    for (const mode of [
      "measure-throw",
      "retract-throw",
      "evaluate-throw",
      "checkpoint-throw",
      "charge-throw",
    ]) {
      let original: boolean = false;
      try {
        run(-0.5, -2, 0.5, 4, mode);
      } catch (error: unknown) {
        original = error === marker;
      }
      checks.push(original);
    }
    for (const row of observations)
      checks.push(
        row.selected.accepted &&
          !row.selected.stalled &&
          row.checkpoints === row.selected.iterations &&
          row.states.length === row.selected.iterations &&
          row.work === row.trials.work &&
          row.directionsUnchanged &&
          row.selected.increment ===
            row.increments[row.states.indexOf(row.selected.state)] &&
          row.selected.increment !== null &&
          nclose(row.selected.increment[0], row.selected.state - 1, 1e-15) &&
          row.trials.baseline +
            row.trials.nominal +
            row.trials.numerical +
            row.trials.corrected +
            row.trials.half ===
            row.selected.iterations &&
          1 +
            row.trials.qualifiedUnselected +
            row.trials.infeasible +
            row.trials.nondecreasing +
            row.trials.armijo ===
            row.selected.iterations &&
          nclose(
            row.selected.cost,
            row.selected.state ** 2 *
              (row === overshoot ? 0.75 : row === full ? 0.5 : 1),
            1e-12,
          ),
      );
    const exhausted: IRecoveryFeasibleTrialObservation = run(-4, null, null, 1);
    const stalled: IRecoveryFeasibleTrialObservation = run(
      -Number.MIN_VALUE,
      null,
      null,
      2,
    );
    let invalidHorizon: boolean = false;
    try {
      run(-0.5, null, null, 0);
    } catch (error: unknown) {
      invalidHorizon = error instanceof Error;
    }
    checks.push(
      !exhausted.selected.accepted &&
        exhausted.selected.increment === null &&
        exhausted.selected.state === 1 &&
        exhausted.selected.iterations === 1 &&
        exhausted.trials.nondecreasing === 1 &&
        !exhausted.selected.stalled &&
        !stalled.selected.accepted &&
        stalled.selected.increment === null &&
        stalled.selected.state === 1 &&
        stalled.selected.iterations === 1 &&
        stalled.selected.stalled &&
        invalidHorizon,
    );
    // At the same normal solution, a cheaper full mixture can retain a larger
    // v-gradient than baseline. Cost protection alone is not a KKT-rate theorem.
    const e: number = 1e-3,
      s: number = 1.5 * e,
      denominator: number = 4 + s * s;
    const tilted: number[] = [(-s * s) / denominator, (-2 * s) / denominator];
    const rho: number = s * s;
    const mixture: number[] = [
      rho * tilted[0],
      (1 - rho) * -s + rho * tilted[1],
    ];
    const sideTrials: IAutoMovieRecoveryFeasibleTrials = {
      baseline: 0,
      nominal: 0,
      numerical: 0,
      corrected: 0,
      half: 0,
      qualifiedUnselected: 0,
      infeasible: 0,
      nondecreasing: 0,
      armijo: 0,
      lastFailure: null,
      work: 0,
    };
    function sideCost(x: readonly number[]): number {
      return 0.5 * (x[0] - 1) ** 2 + 0.75 * x[1] ** 2;
    }
    const sideArc: IAutoMovieRecoverySqpArc = {
      step: mixture,
      sqpStep: null,
      multipliers: [],
      selected: [1],
      correct: null,
      report: {
        qualified: true,
        reason: "authored-cost-rate-limit",
        selectedRows: 1,
        coordinates: 2,
        designRatio: 1,
        maximumViolation: 0,
        equalityResidual: 0,
        stationarityResidual: 0,
        stationarityScale: 1,
        mixWeight: rho,
        equalityBeforeRefinement: 0,
        refinementAttempted: false,
        nominalMixWeight: rho,
        numericalMixAttempted: false,
        numericalMixSupported: false,
        correctionAttempted: false,
        correctionSupported: false,
        correctionTightening: null,
        correctionFailure: null,
        work: 0,
      },
    };
    const sideInitial: number[] = [0, e];
    const side: IAutoMovieRecoveryFeasibleTrialSelection<number[]> =
      requireRecoveryValue(selectRecoveryFeasibleTrial(
        {
          initial: sideInitial,
          evaluate: (x: number[]): number | null =>
            x[0] <= 0 ? sideCost(x) : null,
          linearize: (): never => {
            throw new Error("same-model comparison required");
          },
          retract: (x: number[], p: readonly number[]): ReturnType<IAutoMovieRecoveryFeasibleProblem<number[]>["retract"]> =>
            ({ success: true, value: x.map((value: number, at: number): number => value + p[at]) }),
        },
        sideInitial,
        sideCost(sideInitial),
        tilted,
        -tilted[0] + s * tilted[1],
        sideArc,
        -mixture[0] + s * mixture[1],
        2,
        sideTrials,
        (): undefined => undefined,
        (): undefined => undefined,
      ));
    const tiltedState: number[] = [tilted[0], e + tilted[1]];
    checks.push(
      side.accepted &&
        side.iterations === 2 &&
        side.cost < sideCost(tiltedState) &&
        Math.abs(1.5 * side.state[1]) > Math.abs(1.5 * tiltedState[1]) &&
        sideTrials.qualifiedUnselected === 1 &&
        sideInitial[0] === 0 &&
        sideInitial[1] === e,
    );
    assert.equal(
      checks.every((value: boolean): boolean => value),
      true,
      `same-base actual selection: ${JSON.stringify({ observations, side, sideTrials, checks })}`,
    );
  });
});
