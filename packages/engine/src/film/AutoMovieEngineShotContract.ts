import {
  IAutoMovieBeatEndActorState,
  IAutoMovieCompiledContractRealization,
  IAutoMovieCompiledFormation,
  IAutoMovieCompiledPredicateResult,
  IAutoMovieFormationDesign,
  IAutoMovieMotion,
  IAutoMovieShotContract,
  IAutoMovieShotEventContract,
  IAutoMovieShotParticipant,
  IAutoMovieShotPredicate,
  IAutoMovieShotProgram,
  IAutoMovieShotSourceOutput,
  type IAutoMovieAuthoringDiagnostic,
  type IAutoMovieBlockedBeat,
  type IAutoMovieCompileDefinedShot,
  type IAutoMovieCompiledDefinedShot,
  type IAutoMoviePerformedShot,
  type IAutoMovieRealizeShotContract,
  type IAutoMovieRealizeShotContractProps,
  type IAutoMovieResolveBeatProps,
  type IAutoMovieResult,
  type IAutoMovieShotContractSubjectReader,
  type IAutoMovieStagedSet,
} from "@automovie/interface";

import { prepareBeatSnapshot } from "../internal/beat-snapshot/resolveBeatSnapshot";
import type { ICameraOutcome } from "../internal/shot-contract/ICameraOutcome";
import type { INamedInstant } from "../internal/shot-contract/INamedInstant";
import type { IPriorActors } from "../internal/shot-contract/IPriorActors";
import type { IShotCameraOutcomeInput } from "../internal/shot-contract/IShotCameraOutcomeInput";
import type { IStateOutcome } from "../internal/shot-contract/IStateOutcome";
import { blockBeat } from "../internal/shot-contract/blockBeat";
import { compactFormationPasses } from "../internal/shot-contract/compactFormationPasses";
import { createShotContractSubjectReader } from "../internal/shot-contract/createShotContractSubjectReader";
import { errorText } from "../internal/shot-contract/errorText";
import { fromViolations } from "../internal/shot-contract/fromViolations";
import { prepareEvaluateShotPredicate } from "../internal/shot-contract/prepareEvaluateShotPredicate";
import { prepareRealizeShotCameraOutcome } from "../internal/shot-contract/prepareRealizeShotCameraOutcome";
import { resumeOpeningSnapshot } from "../internal/shot-contract/resumeOpeningSnapshot";
import { resumePoses } from "../internal/shot-contract/resumePoses";
import { resumeStage } from "../internal/shot-contract/resumeStage";
import { shotContractDiagnostic } from "../internal/shot-contract/shotContractDiagnostic";
import { validateShotPhysicsAdvice } from "../internal/shot-contract/validateShotPhysicsAdvice";
import { validateShotProgramContract } from "../internal/shot-contract/validateShotProgramContract";
import { AutoMovieEngineShot } from "./AutoMovieEngineShot";
import { AutoMovieEngineStage } from "./AutoMovieEngineStage";

/** Compile a defined shot and realize its contract. */
export namespace AutoMovieEngineShotContract {
  /** Compile one registered shot through the film owner. */
  export function compileDefinedShot<Context>(
    props: IAutoMovieCompileDefinedShot.IProps<Context>,
  ): IAutoMovieCompiledDefinedShot {
    let program: IAutoMovieShotProgram;
    try {
      program = props.shot.build(props.context);
    } catch (error) {
      const message: string = errorText(error);
      return {
        success: false,
        value: null,
        errors: [
          {
            code: "builder-failed",
            phase: "build",
            domain: "authoring",
            kind: "type",
            severity: "error",
            path: "$shot.build",
            value: message,
            expected: "The registered builder returns a deterministic shot program",
            reason: `The registered builder threw ${message}.`,
            impact:
              "No deterministic program exists, so stage and motion validation cannot run.",
            fix:
              "Correct the named source operation or precondition and return an IAutoMovieShotProgram synchronously.",
          },
        ],
      };
    }

    let phase: IAutoMovieAuthoringDiagnostic["phase"] = "build";
    const warnings: IAutoMovieAuthoringDiagnostic[] = [];
    try {
      const contract: IAutoMovieAuthoringDiagnostic[] =
        validateShotProgramContract(props.shot, program);
      if (contract.length !== 0) return { success: false, value: null, errors: contract };

      phase = "stage";
      const advice: IAutoMovieAuthoringDiagnostic[] = validateShotPhysicsAdvice(
        props.runtime.advice ?? [],
      );
      if (advice.length !== 0) return { success: false, value: null, errors: advice };

      const authoredStage: IAutoMovieStagedSet.IResult = AutoMovieEngineStage.stageScene(
        program.script,
        program.stage,
      );
      warnings.push(...fromViolations("stage", authoredStage.warnings ?? []));
      if (authoredStage.success === false)
        return {
          success: false,
          value: null,
          errors: fromViolations("stage", authoredStage.errors),
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      phase = "blocking";
      const blocked: IAutoMovieBlockedBeat = blockBeat(
        program.script,
        authoredStage.value,
        program.blocking,
        props.runtime.previous,
      );
      warnings.push(...fromViolations("blocking", blocked.warnings ?? []));
      if (blocked.success === false)
        return {
          success: false,
          value: null,
          errors: fromViolations("blocking", blocked.errors),
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      phase = "stage";
      const prior: IPriorActors | null =
        blocked.value.previous === null
          ? null
          : new Map(
              blocked.value.previous.actors.map(
                (
                  actor: IAutoMovieBeatEndActorState,
                ): [string, IAutoMovieBeatEndActorState] => [actor.node, actor],
              ),
            );
      const resumedStage: IAutoMovieStagedSet.IResult =
        prior === null
          ? authoredStage
          : AutoMovieEngineStage.stageScene(
              program.script,
              resumeStage(program.stage, prior),
            );
      if (resumedStage !== authoredStage)
        warnings.push(...fromViolations("stage", resumedStage.warnings ?? []));
      if (resumedStage.success === false)
        return {
          success: false,
          value: null,
          errors: fromViolations("stage", resumedStage.errors),
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      const staged: IAutoMovieStagedSet = resumePoses(
        resumedStage.value,
        prior,
      );

      phase = "performance";
      const performed: IAutoMoviePerformedShot = AutoMovieEngineShot.performShot(
        {
          script: program.script,
          staged,
          performance: program.performance,
          synthesize: props.runtime.synthesize,
          skeleton: props.runtime.skeleton,
          models: props.runtime.models,
          formations: props.runtime.formations,
          formationMotions: props.runtime.formationMotions,
          lightMotions: props.runtime.lightMotions,
          practicalLights: props.runtime.practicalLights,
          practicalSurfaces: program.practicalSurfaces,
          polygonBodyCues: program.polygonBodyCues,
          objectMotions: props.runtime.objectMotions,
          props: props.runtime.props,
          frameFormat: props.runtime.frameFormat,
          cameraClearance: props.runtime.cameraClearance,
          hasActorContext: props.runtime.hasActorContext,
          jointAxes: props.runtime.jointAxes,
          restFrames: props.runtime.restFrames,
          targetAt: props.runtime.targetAt,
          gaits: props.runtime.gaits,
          blocking: blocked.value.blocking,
          shotId: props.shot.id,
          previous: blocked.value.previous,
          surfaceGraphics: program.surfaceGraphics,
          flames: program.flames,
          fonts: props.runtime.fonts,
        },
      );
      warnings.push(...fromViolations("performance", performed.warnings ?? []));
      if (performed.success === false)
        return {
          success: false,
          value: null,
          errors: fromViolations("performance", performed.errors),
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      const motions: IAutoMovieMotion[] = Object.values(performed.value.motions);
      const source: IAutoMovieShotSourceOutput = {
        eventSamples: structuredClone(program.eventSamples),
        scene: staged.scene,
        motions,
        shot: performed.value.shot,
      };
      phase = "contract";
      const measured: IAutoMovieRealizeShotContract.IResult = realizeShotContract(
        {
          contract: {
            ...props.shot.contract,
            id: props.shot.id,
            source: {
              module: `<defineShot:${props.shot.id}>`,
              export: props.shot.id,
            },
          },
          frameFormat: props.runtime.frameFormat,
          world: props.runtime.world ?? null,
          formations: props.runtime.formationDesigns ?? new Map(),
          compiled: {
            ...source,
            models: [...(props.runtime.models ?? [])],
            formations: [...(props.runtime.formations ?? [])],
            // The cues the camera solve read, so the readability grade measures
            // the unit where the camera framed it rather than where it started.
            formationMotions: [...(props.runtime.formationMotions ?? [])],
          },
          skeleton: props.runtime.skeleton,
        },
      );
      warnings.push(...(measured.warnings ?? []));
      const artifacts = {
        source,
        realization: measured.value,
        advice: structuredClone(props.runtime.advice ?? []),
      };
      if (!measured.success)
        return {
          success: false,
          value: { ...artifacts, continuity: null },
          ...(warnings.length === 0 ? {} : { warnings }),
          errors: measured.errors,
        };

      phase = "continuity";
      const replantedNodes: Set<string> = new Set(
        performed.value.plants.map((entry: IAutoMoviePerformedShot.IPlant) => entry.node),
      );
      const carriedPlants = (props.runtime.plants ?? []).flatMap((entry, index) =>
        replantedNodes.has(entry.node)
          ? []
          : [{ entry, path: `$input.runtime.plants[${index}].node` }],
      );
      const continuityProps: IAutoMovieResolveBeatProps = {
        beat: props.shot.contract.beat,
        scene: staged.scene,
        shot: performed.value.shot,
        motions,
        mounts: staged.mounts,
        plants: [...carriedPlants.map(({ entry }) => entry), ...performed.value.plants],
      };
      const prepared = prepareBeatSnapshot(continuityProps, "$continuity", [
        ...carriedPlants.map(({ path }) => path),
        ...performed.value.plants.map((_, index) => `$performance.plants[${index}].node`),
      ]);
      warnings.push(...fromViolations("continuity", prepared.warnings ?? []));
      const sampleContinuity = (
        snapshot: NonNullable<typeof prepared.value>,
      ): IAutoMovieCompiledDefinedShot.IContinuity => ({
        opening: resumeOpeningSnapshot(snapshot.sample(0), prior, staged.supports),
        closing: snapshot.sample(continuityProps.shot.duration),
      });
      if (!prepared.success)
        return {
          success: false,
          value: {
            ...artifacts,
            continuity: prepared.value === null
              ? null
              : sampleContinuity(prepared.value),
          },
          errors: fromViolations("continuity", prepared.errors),
          ...(warnings.length === 0 ? {} : { warnings }),
        };
      return {
        success: true,
        ...(warnings.length === 0 ? {} : { warnings }),
        value: {
          ...artifacts,
          continuity: sampleContinuity(prepared.value),
        },
      };
    } catch (error) {
      const message: string = errorText(error);
      return {
        success: false,
        value: null,
        ...(warnings.length === 0 ? {} : { warnings }),
        errors: [
          {
            code: "pipeline-failed",
            phase,
            domain: "authoring",
            kind: "type",
            severity: "error",
            path: `$${phase}`,
            value: message,
            expected: `The ${phase} phase completes its registered operation`,
            reason: `The ${phase} pipeline threw ${message}.`,
            impact:
              "The public authoring boundary cannot publish a partially measured or partially validated shot.",
            fix:
              "Correct the runtime capability, authored value, or duplicate continuity input named by the fact, then compile the same registered export again.",
          },
        ],
      };
    }
  }

  /**
   * Grade a shot contract against the compiled artifacts that claim to realize
   * it, measuring every outcome from the compiled scene, motions, camera and
   * event samples rather than from the contract's own prose.
   *
   * Opening states are graded at second 0 and closing states at
   * `durationSeconds`. Each event is graded at its source sample's time and
   * passes only when every declared subject resolves, its sample exists and is
   * finite inside its window, and its predicates pass; the sample list itself
   * must name every contract event exactly once. The camera is sampled at 0,
   * every review frame and `durationSeconds`, deduplicated and ascending, and a
   * sample passes only when every required subject resolves, its box intersects
   * the clipped view frustum of the cropped raster, and the box's depth range
   * satisfies the camera's depth-precision constraint. A formation participant
   * must materialize its designed count in contiguous chunks; an actor
   * participant must be a performed scene node.
   *
   * A missing reference or unreadable sample fails the affected requirement
   * and reports the original problem. Independent measurements remain usable.
   *
   * @param props The contract, the compiled artifacts, and the design context.
   * @returns The realization record and findings in grading order.
   */
  export function realizeShotContract(
    props: IAutoMovieRealizeShotContractProps,
  ): IAutoMovieRealizeShotContract.IResult {
    const reader: IAutoMovieShotContractSubjectReader =
      createShotContractSubjectReader(props);
    const errors: IAutoMovieAuthoringDiagnostic[] = [];
    const warnings: IAutoMovieAuthoringDiagnostic[] = [];
    function fail(path: string, value: unknown, field: string, expectation: string): void {
      errors.push(shotContractDiagnostic({
        kind: "coverage",
        path,
        value,
        expected: expectation,
        reason: `${field} ${expectation}.`,
        fix: "Correct the scene, motion, camera, or source event sample named by the grade.",
      }));
    }
    function measurePredicates(
      predicates: readonly IAutoMovieShotPredicate[],
      time: number,
    ): IAutoMovieCompiledPredicateResult[] {
      return predicates.map((predicate) => {
        const result = prepareEvaluateShotPredicate(reader, predicate)(time);
        warnings.push(...(result.warnings ?? []));
        if (!result.success) errors.push(...result.errors);
        return result.value;
      });
    }
    function gradeState(
      state: IAutoMovieShotContract["opening"][number],
      time: number,
      path: string,
      field: string,
      expectation: string,
    ): IStateOutcome {
      const predicates: IAutoMovieCompiledPredicateResult[] =
        measurePredicates(state.predicates, time);
      const passed: boolean = predicates.every(
        (predicate: IAutoMovieCompiledPredicateResult): boolean =>
          predicate.passed,
      );
      if (predicates.some((predicate) => !predicate.passed && predicate.actual !== null))
        fail(path, predicates, `${field} "${state.id}"`, expectation);
      return { id: state.id, predicates, passed };
    }
    const opening: IStateOutcome[] = props.contract.opening.map(
      (state, index): IStateOutcome =>
        gradeState(
          state,
          0,
          `$shot.contract.opening[${index}]`,
          "opening state",
          "must satisfy every typed predicate at time 0",
        ),
    );
    const closing: IStateOutcome[] = props.contract.closing.map(
      (state, index): IStateOutcome =>
        gradeState(
          state,
          props.contract.durationSeconds,
          `$shot.contract.closing[${index}]`,
          "closing state",
          `must satisfy every typed predicate at ${props.contract.durationSeconds}s`,
        ),
    );

    const samples: Map<string, INamedInstant> = new Map();
    props.compiled.eventSamples.forEach((sample) => {
      samples.set(sample.id, sample);
    });
    if (
      samples.size !== props.compiled.eventSamples.length ||
      samples.size !== props.contract.events.length
    )
      fail(
        "$shot.compiled.eventSamples",
        props.compiled.eventSamples,
        "eventSamples",
        "must name every authoritative event exactly once",
      );
    const events: IAutoMovieCompiledContractRealization["events"] =
      props.contract.events.map(
        (
          event: IAutoMovieShotEventContract,
          index: number,
        ): IAutoMovieCompiledContractRealization["events"][number] => {
          const sample: INamedInstant | undefined = samples.get(
            event.id,
          );
          const time: number = sample?.time ?? event.window.from;
          const path: string = `$shot.contract.events[${index}]`;
          const predicates: IAutoMovieCompiledPredicateResult[] =
            measurePredicates(event.predicates, time);
          const samplePassed: boolean =
            sample !== undefined &&
            event.subjects.every(
              (subject: string): boolean =>
                reader.node(subject) !== undefined ||
                reader.formation(subject) !== undefined,
            ) &&
            time >= event.window.from &&
            time <= event.window.to;
          const compared: boolean = predicates.every((predicate) => predicate.passed);
          if (
            !samplePassed ||
            predicates.some((predicate) => !predicate.passed && predicate.actual !== null)
          )
            fail(
              path,
              { event: event.id, time, predicates },
              `event "${event.id}"`,
              `must resolve every declared subject and have one source sample inside ${event.window.from}..${event.window.to}s whose typed predicates all pass`,
            );
          return { id: event.id, time, predicates, passed: samplePassed && compared };
        },
      );

    const cameraTimes: number[] = [
      ...new Set<number>([
        0,
        ...props.contract.reviewFrames.map((frame) => frame.time),
        props.contract.durationSeconds,
      ]),
    ].sort((left, right) => left - right);
    const cameraInput: IShotCameraOutcomeInput = {
      requiredSubjects: props.contract.camera.requiredSubjects,
      cameras: props.compiled.scene.cameras,
      camera: props.compiled.shot.camera,
      cameraMotion: props.compiled.shot.cameraMotion,
      frameFormat: props.frameFormat,
    };
    const readCamera = prepareRealizeShotCameraOutcome(
      cameraInput,
      () => reader.prepareCameraSubjects(cameraInput.requiredSubjects),
    );
    const camera: ICameraOutcome[] = [];
    for (const time of cameraTimes) {
      const outcome: IAutoMovieResult<ICameraOutcome, IAutoMovieAuthoringDiagnostic> =
        readCamera(time);
      camera.push(outcome.value);
      warnings.push(...(outcome.warnings ?? []));
      if (!outcome.success) errors.push(...outcome.errors);
      else if (!outcome.value.passed)
        fail(
          "$shot.contract.camera",
          outcome.value,
          `camera at ${time}s`,
          "must resolve every required subject bound intersecting the current camera frustum and satisfying its clipping range and declared depth precision",
        );
    }

    const formations: IAutoMovieCompiledContractRealization["formations"] =
      props.contract.participants.flatMap(
        (
          participant: IAutoMovieShotParticipant,
          index: number,
        ): IAutoMovieCompiledContractRealization["formations"] => {
          if (participant.kind !== "formation") return [];
          const design: IAutoMovieFormationDesign | undefined =
            props.formations.get(participant.id);
          const formation: IAutoMovieCompiledFormation | undefined =
            reader.formation(participant.id);
          const passed: boolean =
            design !== undefined &&
            formation !== undefined &&
            compactFormationPasses(design, formation);
          if (passed === false)
            fail(
              `$shot.contract.participants[${index}]`,
              participant.id,
              `formation "${participant.id}"`,
              `must materialize one compact ${design?.count ?? 0}-slot runtime with matching anonymous/hero count and contiguous chunks`,
            );
          return [
            {
              id: participant.id,
              count: formation?.count ?? 0,
              min: formation?.bounds.min ?? { x: 0, y: 0, z: 0 },
              max: formation?.bounds.max ?? { x: 0, y: 0, z: 0 },
              passed,
            },
          ];
        },
      );

    props.contract.participants.forEach((participant, index) => {
      if (
        participant.kind === "actor" &&
        (reader.node(participant.id) === undefined ||
          reader.performance(participant.id) === undefined)
      )
        fail(
          `$shot.contract.participants[${index}]`,
          participant.id,
          `actor "${participant.id}"`,
          "must be a current performed scene node",
        );
    });

    const value: IAutoMovieCompiledContractRealization = {
      version: 1,
      shot: props.contract.id,
      opening,
      closing,
      events,
      camera,
      formations,
    };
    return errors.length === 0
      ? { success: true, value, ...(warnings.length > 0 ? { warnings } : {}) }
      : { success: false, value, errors, ...(warnings.length > 0 ? { warnings } : {}) };
  }
}
