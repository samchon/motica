import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanForceResponse,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResolveBalanceOutcome,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanForce } from "../../../authoring/AutoMovieMotionHumanForce";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import type { ResponseInstant } from "./ResponseInstant";
import { fulcrum as humanForceResponseFulcrum } from "./fulcrum";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * A partner's response to a pull through grips, the outcomes of `perturb` a
 * sustained force decides: `resist`, `yield` and `thrown`, each the force
 * owner's answer (`AutoMovieMotionHumanForce.respond`, `pivot`) over a stand.
 *
 * The pull is the sustained forces on the performer open at the action's
 * start, or the first to open within the action, answered from its onset, the
 * body standing until then, as a pull through grips begins only once they close
 * (the grip, kumikata, comes before kuzushi, tsukuri and kake: Kano, Kodokan
 * Judo, Kodansha 1986).
 *
 * - **resist**: the counter-lean, held until the pull ends, at least until it
 *   is full (`braced`).
 * - **yield**: the draw along the pull until the base breaks (`kuzushi`, the
 *   plan's end).
 * - **thrown**: the draw to `kuzushi`, then the turn over the thrower's fulcrum
 *   (`fulcrum`, a region of `partner`) and the flight to `land`, where the
 *   composition cuts into the fall or the breakfall.
 */

/**
 * Plan the response.
 *
 * @param context The action's context, `perturb`'s.
 * @param chosen The author's outcome.
 * @param outcome The engine's balance outcome of the impulses at the start,
 *   which `perturb` computed.
 * @returns The planned response or a `parameter` refusal on `outcome` when an impulse at the start
 *   already fells the body that is asked to resist, and the force owner's
 *   refusals; a `participant` refusal on `fulcrum` for a throw with no
 *   thrower or fulcrum.
 */
export function prepare(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanForceResponse.IParams>,
  chosen: IAutoMovieMotionHumanForceResponse.Outcome,
  outcome: IAutoMovieResolveBalanceOutcome.IOutcome,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  // An impulse at the start that already fells the body leaves nothing to
  // resist the pull with.
  if (chosen === "resist" && outcome.outcome === "fall")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "outcome",
      value: chosen,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: outcome.bounds.step,
        unit: "N s",
      },
      reason:
        "an impulse at the start fells the body, which cannot then resist the pull",
      fix: "give a smaller impulse, or let the body fall",
    }, context.offset);
  const support: ReturnType<typeof humanForceResponseFulcrum> | undefined =
    chosen === "thrown" ? humanForceResponseFulcrum(context) : undefined;
  if (support?.success === false) return support;
  const pivot: IAutoMovieMotionHumanForce.IFulcrum | undefined = support?.value;
  const response: ReturnType<typeof AutoMovieMotionHumanForce.response> =
    AutoMovieMotionHumanForce.response(context, {
      start: 0,
      outcome: chosen === "resist" ? "resist" : "drawn",
      ...(pivot === undefined ? {} : { pivot }),
    });
  if (response.value === null) return noHumanMotionValue(response);
  const read: IAutoMovieMotionHumanForce.IResponse = response.value;
  const thrown: boolean = pivot !== undefined && response.success;

  // The answer's phases: the pull's own instants.
  const answer: number =
    chosen === "resist" ? Math.max(read.ends, read.braced) : read.broken;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<ResponseInstant>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "answer", length: answer, fixed: true },
        ...(!thrown
          ? []
          : [
              {
                name: "throw" as const,
                length: read.land! - read.broken,
                fixed: true,
              },
            ]),
      ],
    });
  if (!timed.success) {
    const warnings: IAutoMovieMotionError[] = [
      ...(response.warnings ?? []), ...(timed.warnings ?? []),
    ];
    return {
      ...timed,
      errors: response.success ? timed.errors : [...response.errors, ...timed.errors],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  const phases: IAutoMovieMotionHumanPhases<ResponseInstant> = timed.value;
  const parts: IAutoMovieMotionHumanAuthoring.IPrepareResult["parts"][number][] = [
    AutoMovieMotionHumanForce.respond(context, {
      phases,
      start: "start",
      end: thrown ? "throw" : "end",
      outcome: chosen === "resist" ? "resist" : "drawn",
    }),
    ...(thrown
      ? [
          AutoMovieMotionHumanForce.pivot(context, {
            phases,
            start: "start",
            ...pivot!,
          }),
        ]
      : response.success ? [] : [{ ...response, value: null }]),
  ];
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.stand(context, { phases }),
    parts,
    });
  const warnings: IAutoMovieMotionError[] = [
    ...(response.success ? response.warnings ?? [] : []),
    ...(timed.warnings ?? []),
    ...(prepared.warnings ?? []),
  ];
  return warnings.length === 0 ? prepared : { ...prepared, warnings };
}
