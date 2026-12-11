import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineAir,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieResult,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../../authoring/AutoMovieMotionHumanFrame";
import { ZERO } from "../../../reference-frames/ZERO";
import type { IDescent } from "./IDescent";
import type { IHumanFallPath } from "./IHumanFallPath";
import type { IState } from "./IState";
import { crossingLimit } from "./crossingLimit";
import { prepareDescent } from "./prepareDescent";
import { prepareDragInterval } from "./prepareDragInterval";
import { prepareVertical } from "./prepareVertical";
import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";

/** Bind the air, exit and landing geometry, then prepare each drag interval. */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureFall,
  origin: IAutoMovieVector3,
  start: number,
): IAutoMovieResult<IHumanFallPath, IAutoMovieMotionError, IHumanFallPath | null> {
  const { canopy, drag, land } = props;
  const values: ReadonlyArray<readonly [string, number, string]> = [
    ["drag", drag, "m²"],
    ...(canopy === undefined ? [] : [
      ["canopy.height", canopy.height, "m"],
      ["canopy.drag", canopy.drag, "m²"],
      ["canopy.inflation", canopy.inflation, "s"],
    ] as const),
  ];
  for (const [axis, value, unit] of values) {
    const bound = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit, open: "minimum",
    });
    if (!bound.success) return bound;
  }
  const landing: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> | undefined =
    land === undefined ? undefined : AutoMovieMotionHumanFrame.prepareAt(context, { target: land })(start);
  if (landing?.success === false) return landing;
  const target: IAutoMovieVector3 | undefined = landing?.value.position;
  const ground: number = target?.y ?? 0;
  const drop: number = origin.y - ground;
  if (drop <= 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "land",
      value: ground,
      reason: `the landing height ${ground} m is at or above the exit at ${origin.y} m`,
      fix: "place the exit above the landing",
    }, context.offset + start, target ?? origin), landing);
  if (canopy !== undefined && canopy.height >= drop)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "canopy.height",
      value: canopy.height,
      feasible: { kind: "range", minimum: 0, maximum: drop, open: "both", unit: "m" },
      reason: `the canopy opens at ${canopy.height} m above the landing, but the exit is only ${drop} m above it`,
      fix: "open the canopy below the exit",
    }, context.offset + start, origin), landing);

  const factor: number =
    AutoMovieEngineAir.DENSITY / (2 * context.body.massModel.mass);
  const k: number = factor * drag;
  const terminal: number = Math.sqrt(AutoMovieEngineGravity.STANDARD / k);
  const launch: IState = {
    position: { ...origin },
    velocity: props.velocity === undefined ? ZERO : { ...props.velocity },
  };
  const descended: ReturnType<typeof prepareDescent> = prepareDescent(
    launch,
    k,
    drop - (canopy?.height ?? 0),
  );
  const warnings: IAutoMovieMotionError[] = [...(landing?.warnings ?? [])];
  const descent: IDescent = descended.value;
  relayWarnings(descended, 0, descent.at);
  if (!descended.success) return stopped(descended, descent.end, descent.at, 0);
  const open: number = descent.end;
  let end: number = open;
  let inflated: number | undefined;
  let at: IDescent["at"] = descent.at;
  if (canopy !== undefined) {
    const opening: IState = descent.at(open);
    const openK: number = factor * canopy.drag;
    // Schulte and Moore, NASA CPAS (2011), eq. 2: interpolate drag area over the
    // fill time as a power of elapsed fraction. Use one stage with exponent
    // one and no overinflation. RocketPy 9bd6ad3 supplies the height trigger
    // and Cd A interface, but applies its full drag after a delay.
    // https://ntrs.nasa.gov/citations/20110011157
    const fillEnd: number = Math.min(
      canopy.inflation,
      crossingLimit(
        opening,
        Math.min(k, openK),
        Math.max(k, openK),
        canopy.height,
      ),
    );
    const filling: ReturnType<typeof prepareDragInterval> =
      k === openK && opening.velocity.x === 0 && opening.velocity.z === 0
        ? { success: true, value: { end: fillEnd, at: prepareVertical(opening, k, canopy.height).at } }
        : prepareDragInterval(
            opening,
            fillEnd,
            (t: number): number => k + (openK - k) * (t / canopy.inflation),
          );
    const fill: IDescent["at"] = filling.value.at;
    relayWarnings(filling, open, fill);
    const through: number = filling.value.end;
    const full: IState = fill(through);
    if (!filling.success && full.position.y > ground)
      return stopped(filling, open + through, duringFill, open, open);
    if (through < canopy.inflation || full.position.y <= ground) {
      const last = full.position.y < ground
        ? AutoMovieEngineMath.bracketedRoot(
            (time: number): number => fill(time).position.y - ground, 0, through,
            AutoMovieEngineFilmTolerance.REFINEMENT / (10 * Math.max(1, -full.velocity.y)),
          )
        : through;
      const until = open + last;
      const witness: IState = last === through ? full : fill(last);
      const refused = refuseHumanMotion({
        kind: "parameter",
        axis: "canopy.height",
        value: canopy.height,
        reason: `the drop from ${canopy.height} m reaches the landing before the canopy finishes inflating in ${canopy.inflation} s`,
        fix: "open higher or shorten the inflation time",
      }, context.offset + start + until, witness.position);
      return {
        ...refused,
        value: {
          measure: { open, land: until, terminal, speed: AutoMovieEngineVector3.length(witness.velocity) },
          opened: open,
          landed: false,
          at: duringFill,
        },
        ...notices(),
      };
    }
    const until: number = open + through;
    const inflatedFall: ReturnType<typeof prepareDescent> = prepareDescent(
      full,
      openK,
      full.position.y - ground,
    );
    const under: IDescent = inflatedFall.value;
    inflated = until;
    end = until + under.end;
    at = (t: number): IState => {
      if (t < open) return descent.at(t);
      return t < until ? fill(t - open) : under.at(t - until);
    };
    relayWarnings(inflatedFall, until, under.at);
    if (!inflatedFall.success) return stopped(inflatedFall, end, at, until, open, inflated);

    function duringFill(t: number): IState {
      return t < open ? descent.at(t) : fill(t - open);
    }
  }

  const arrived: IState = at(end);
  const value: IHumanFallPath = {
    measure: { open, land: end, terminal, speed: AutoMovieEngineVector3.length(arrived.velocity) },
    ...(inflated === undefined ? {} : { inflated }),
    at,
  };
  if (target !== undefined) {
    const miss: number = AutoMovieEngineVector3.distance(
      arrived.position,
      target,
    );
    if (miss > AutoMovieEngineFilmTolerance.SITE) {
      const refused = refuseHumanMotion({
        kind: "reach",
        axis: "land",
        value: miss,
        reason: `the descent misses the landing target by ${miss.toFixed(3)} m`,
        fix: "put the landing on the descent path or change the exit velocity",
      }, context.offset + start + end, arrived.position);
      return { ...refused, value: { ...value, landed: false }, ...notices() };
    }
  }
  return { success: true, value, ...notices() };

  function notices(): Pick<ReturnType<typeof prepare>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }

  function relayWarnings(
    result: ReturnType<typeof prepareDragInterval>,
    stage: number,
    read: IDescent["at"],
  ): void {
    for (const warning of result.warnings ?? [])
      warnings.push(report(warning, stage, read(warning.time).position));
  }

  function report(
    source: IAutoMovieTrajectoryIntegrationError,
    stage: number,
    point: IAutoMovieVector3,
  ): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "reach", axis: "fall", value: source.time,
      reason: source.reason, fix: source.fix, source,
    }, context.offset + start + stage + source.time, point, source.severity);
  }

  function stopped(
    failure: IAutoMovieResult.IFailure<IDescent, IAutoMovieTrajectoryIntegrationError>,
    end: number,
    read: IDescent["at"],
    stage: number,
    opened?: number,
    inflated?: number,
  ): IAutoMovieResult.IFailure<IHumanFallPath | null, IAutoMovieMotionError> {
    const witness: IState = read(end);
    return {
      success: false,
      value: end === 0 ? null : {
        measure: {
          open: opened ?? end,
          land: end,
          terminal,
          speed: AutoMovieEngineVector3.length(witness.velocity),
        },
        ...(opened === undefined ? {} : { opened }),
        ...(inflated === undefined ? {} : { inflated }),
        landed: false,
        at: read,
      },
      errors: failure.errors.map((finding: IAutoMovieTrajectoryIntegrationError): IAutoMovieMotionError =>
        report(finding, stage, read(stage + finding.time).position),
      ),
      ...notices(),
    };
  }
}
