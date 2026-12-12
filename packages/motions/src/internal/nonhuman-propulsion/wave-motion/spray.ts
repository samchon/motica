import {
  AutoMovieEngineFluid,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineViolationCollector,
} from "@automovie/engine";
import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidSpraySample,
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
  IAutoMovieConstraintError,
  IAutoMovieConstraintValidation,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionWave } from "../../../entity/AutoMovieMotionWave";
import { prefixPreparedDomainFinding } from "../../entity-interaction/prefixPreparedDomainFinding";

/**
 * Stage a solved water patch and its decorative spray at a cue.
 *
 * Every state owns one half-open film step. Its water height supplies the
 * particle origin, and the Engine samples births, seeded trajectories,
 * lifetimes and distance thinning on the state's original domain clock.
 * The surface read supplies a world mesh from that same state. After the
 * last film step both reads are inactive. Seeking does not solve water or
 * retain playback state.
 *
 * @param props Admitted fluid inputs, consecutive solved states and a film cue.
 * @returns Placed spray and surface readers, or null with located domain, state or clock violations.
 * @see {@link AutoMovieEngineFluid.prepareFluidSpray}
 * @see {@link AutoMovieEngineFluid.prepareFluidSurfaceGeometry}
 * @evidence contracts/development/common.md#meaningful-documentation Specifies the cue, half-open stepping, solver clock and refusals.
 * @evidence contracts/development/implementation.md#principled-implementation Validates the domain and consecutive source steps, then selects the owner of each film second and reuses the Engine spray law.
 * @evidence contracts/development/implementation.md#efficient-algorithms Prepares film keys, spray emitters and the surface grid once. Each active read projects only the selected state.
 */
export function spray(
  props: AutoMovieMotionWave.ISpray,
): IAutoMovieResult<AutoMovieMotionWave.IPreparedSpray, IAutoMovieConstraintError, null> {
  const { domain, start }: AutoMovieMotionWave.ISpray = props;
  const domainCheck: IAutoMovieConstraintValidation =
    AutoMovieEngineFluid.validateFluidDomain({ domain });
  if (!domainCheck.success)
    return {
      success: false,
      value: null,
      errors: domainCheck.errors.map(prefixPreparedDomainFinding),
      ...(domainCheck.warnings === undefined ? {} : {
        warnings: domainCheck.warnings.map(prefixPreparedDomainFinding),
      }),
    };

  const findings: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  const states: IAutoMovieFluidState[] = [...props.states];
  const dt: number = domain.solver.fixedStepDuration;
  const end: number = start + states.length * dt;
  const { columns, rows }: IAutoMovieFluidDomain["grid"] = domain.grid;
  const lengths = [
    ["depth", columns * rows],
    ["velocityX", (columns + 1) * rows],
    ["velocityZ", columns * (rows + 1)],
  ] as const;
  if (states.length === 0 || states.length > domain.solver.maxSteps + 1)
    findings.push(
      "range",
      "$input.states",
      `supply 1 to ${domain.solver.maxSteps + 1} consecutive states from step zero`,
      states.length,
    );
  if (start >= end || end === Infinity)
    findings.push(
      "temporal",
      "$input.start",
      "a finite nonempty film window",
      start,
    );

  const starts: number[] = states.map((state, index): number => {
    const path: string = `$input.states[${index}]`;
    const elapsed: number = index * dt;
    if (state.domain !== domain.id)
      findings.push(
        "type",
        `${path}.domain`,
        `fluid domain ${domain.id}`,
        state.domain,
      );
    if (state.step !== index || state.time !== elapsed)
      findings.push(
        "temporal",
        path,
        `absolute step ${index} at ${elapsed} seconds`,
        { step: state.step, time: state.time },
      );
    for (const [field, length] of lengths)
      if (state[field].length !== length)
        findings.push(
          "type",
          `${path}.${field}`,
          `${length} solved ${field === "depth" ? "depths" : "face velocities"}`,
          state[field].length,
        );
    const filmTime: number = start + elapsed;
    if (filmTime >= start + (index + 1) * dt)
      findings.push(
        "temporal",
        "$input.start",
        "distinct film times for adjacent fluid steps",
        start,
      );
    return filmTime;
  });
  const validation: IAutoMovieConstraintValidation = findings.toValidation();
  const warnings: readonly IAutoMovieConstraintError[] = [
    ...(domainCheck.warnings?.map(prefixPreparedDomainFinding) ?? []),
    ...(validation.warnings ?? []),
  ];
  const advice: Pick<IAutoMovieConstraintValidation, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!validation.success) return { ...validation, value: null, ...advice };

  const contains: (time: number) => boolean =
    AutoMovieEngineMotionSampling.prepareContains({ start, end });
  const after: (time: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      starts.length,
      (index: number): number => starts[index]!,
    );
  const surface: (state: IAutoMovieFluidState) => IAutoMovieFluidSurface =
    AutoMovieEngineFluid.prepareFluidSurfaceGeometry(domain);
  const spray: ReturnType<typeof AutoMovieEngineFluid.prepareFluidSpray> =
    AutoMovieEngineFluid.prepareFluidSpray(domain);
  return {
    success: true,
    ...advice,
    value: {
      start,
      end,
      at: (
        filmTime: number,
        cameraDistance: number = 0,
      ): IAutoMovieFluidSpraySample | null => {
        const state: IAutoMovieFluidState | null = readState(filmTime);
        return state === null ? null : spray(state, cameraDistance);
      },
      surface: (filmTime: number): IAutoMovieFluidSurface | null => {
        const state: IAutoMovieFluidState | null = readState(filmTime);
        return state === null ? null : surface(state);
      },
    },
  };

  function readState(filmTime: number): IAutoMovieFluidState | null {
    return contains(filmTime) ? states[after(filmTime) - 1]! : null;
  }
}
