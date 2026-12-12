import {
  IAutoMovieShotActorProgram,
  IAutoMovieShotEventContract,
  IAutoMovieShotProgram,
  IAutoMovieStageActor,
  type IAutoMovieAuthoringDiagnostic,
  type IAutoMovieDefinedShot,
} from "@automovie/interface";

import type { IEventSample } from "./IEventSample";

/**
 * Hold a built shot program to its registration before `compileDefinedShot`
 * stages it, returning every `build`-phase `contract-mismatch` diagnostic at
 * once; an empty list means the program may be staged.
 *
 * The staged scene id must equal the registered scene, and blocking and
 * performance must both carry the contract's beat and `durationSeconds`
 * exactly. Each actor program must name a distinct staged actor and a model,
 * with a finite speed above zero and a finite non-negative eye height; only
 * the first failing fact of an actor is reported. Event samples must cover
 * every contract event exactly once, each finite and inside its inclusive
 * window in shot-local seconds, and may name no undeclared event.
 */
export function validateShotProgramContract<Context>(
  shot: IAutoMovieDefinedShot<Context>,
  program: IAutoMovieShotProgram,
): IAutoMovieAuthoringDiagnostic[] {
  const diagnostics: IAutoMovieAuthoringDiagnostic[] = [];
  function mismatch(
    path: string,
    actual: unknown,
    expected: unknown,
    correction: string,
  ): void {
    if (actual === expected) return;
    diagnostics.push({
      domain: "authoring",
      kind: "type",
      severity: "error",
      code: "contract-mismatch",
      phase: "build",
      path,
      value: actual,
      expected: `Equal the registered value ${JSON.stringify(expected)}`,
      reason: `${path} is ${JSON.stringify(actual)} but the registration requires ${JSON.stringify(expected)}.`,
      impact:
        "The source program would self-certify a different artifact than the registered contract.",
      fix: correction,
    });
  }
  mismatch(
    "$program.stage.scene.id",
    program.stage.scene.id,
    shot.scene,
    "Make the staged scene id equal the scene declared by defineShot.",
  );
  mismatch(
    "$program.blocking.beat",
    program.blocking.beat,
    shot.contract.beat,
    "Make blocking.beat equal the registered contract beat.",
  );
  mismatch(
    "$program.performance.beat",
    program.performance.beat,
    shot.contract.beat,
    "Make performance.beat equal the registered contract beat.",
  );
  mismatch(
    "$program.blocking.duration",
    program.blocking.duration,
    shot.contract.durationSeconds,
    "Make blocking.duration equal the registered contract duration.",
  );
  mismatch(
    "$program.performance.duration",
    program.performance.duration,
    shot.contract.durationSeconds,
    "Make performance.duration equal the registered contract duration.",
  );

  const stagedActors: string[] = program.stage.actors.map(
    (actor: IAutoMovieStageActor): string => actor.node,
  );
  const actorFacts: Map<string, number> = new Map();
  program.actors.forEach(
    (actor: IAutoMovieShotActorProgram, index: number): void => {
      const path: string = `$program.actors[${index}]`;
      const first: number | undefined = actorFacts.get(actor.node);
      const invalid: string | null =
        first !== undefined
          ? `node "${actor.node}" duplicates $program.actors[${first}].node`
          : stagedActors.includes(actor.node) === false
            ? `node "${actor.node}" is absent from stage.actors`
            : actor.speed <= 0
              ? `speed is ${JSON.stringify(actor.speed)} instead of above zero`
              : actor.eyeHeight < 0
                ? `eyeHeight is ${JSON.stringify(actor.eyeHeight)} instead of non-negative`
                : null;
      if (invalid === null) actorFacts.set(actor.node, index);
      else
        diagnostics.push({
          domain: "authoring",
          kind: "type",
          severity: "error",
          code: "contract-mismatch",
          phase: "build",
          path,
          value: actor,
          expected: "One staged, measured actor per node",
          reason: `${path} ${invalid}.`,
          impact:
            "The host cannot bind this thin actor program to one measured staged runtime.",
          fix:
            "Use one staged actor node and one builder model id, then provide positive speed and non-negative eye height.",
        });
    },
  );

  const samples: Map<string, number> = new Map();
  program.eventSamples.forEach((sample: IEventSample, index: number): void => {
    if (samples.has(sample.id))
      diagnostics.push({
        domain: "authoring",
        kind: "type",
        severity: "error",
        code: "contract-mismatch",
        phase: "build",
        path: `$program.eventSamples[${index}].id`,
        value: sample.id,
        expected: "Exactly one sample per registered event",
        reason: `Event sample "${sample.id}" is duplicated.`,
        impact:
          "A declared semantic event would have more than one claimed authority time.",
        fix:
          "Return exactly one independently chosen sample for each registered event id.",
      });
    samples.set(sample.id, sample.time);
  });
  const declared: string[] = [];
  shot.contract.events.forEach((event: IAutoMovieShotEventContract): void => {
    declared.push(event.id);
    const time: number | undefined = samples.get(event.id);
    if (
      time === undefined ||
      time < event.window.from ||
      time > event.window.to
    )
      diagnostics.push({
        domain: "authoring",
        kind: "type",
        severity: "error",
        code: "contract-mismatch",
        phase: "build",
        path: "$program.eventSamples",
        value: time,
        expected: `One sample within ${event.window.from}..${event.window.to}s`,
        reason:
          time === undefined
            ? `Event "${event.id}" has no sample.`
            : `Event "${event.id}" is sampled at ${time}s outside ${event.window.from}..${event.window.to}s.`,
        impact:
          "The engine cannot independently measure the event inside its authoritative window.",
        fix: `Return one "${event.id}" sample inside its registered event window.`,
      });
  });
  for (const id of samples.keys())
    if (declared.includes(id) === false)
      diagnostics.push({
        domain: "authoring",
        kind: "type",
        severity: "error",
        code: "contract-mismatch",
        phase: "build",
        path: "$program.eventSamples",
        value: id,
        expected: "Each sample names a registered event",
        reason: `Event sample "${id}" is not declared by the registered contract.`,
        impact:
          "Source output would invent an event instead of realizing an authoritative requirement.",
        fix:
          "Remove the sample or add the intended measurable event to defineShot's contract.",
      });
  return diagnostics;
}
