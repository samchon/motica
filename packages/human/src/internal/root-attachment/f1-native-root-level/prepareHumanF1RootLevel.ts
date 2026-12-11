import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineConstruction,
  AutoMovieEngineMath,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieHumanF1NativeRoot,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewFullSource,
  IAutoMovieSolidSurface,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { IHumanF1NativeRootLevelField } from "./IHumanF1NativeRootLevelField";
import { humanF1NativeRootLevelRadius } from "./humanF1NativeRootLevelRadius";

/**
 * Solve each original chart ray on the current parent; every emitted point
 * belongs to that source.
 */
export function prepareHumanF1RootLevel(
  input: IInput,
): IAutoMovieHumanF1NativeRoot.ILevelResult {
  const {
    original: old,
    prepared,
    parent,
    reader,
    candidate,
    scale,
    footprint,
  }: IInput = input;
  if (
    parent.name !== old.input.parent.name ||
    candidate.name !== old.input.child.name
  )
    throw new Error(
      "root level source identity differs from its original material owner",
    );
  const oldLoop: IAutoMovieConstructionPortLoop = old.input.loop;
  const activeLoop: IAutoMovieConstructionPortLoop = footprint ?? oldLoop;
  const frame: IAutoMovieLoftSectionFrame = candidate.axis.at(
    prepared.metric.station,
  );
  const field: IHumanF1NativeRootLevelField = humanF1NativeRootLevelRadius(
    frame,
    prepared.metric.depth * scale[0],
    prepared.metric.breadth * scale[1],
  );
  const identity: boolean =
    scale[0] === 1 &&
    scale[1] === 1 &&
    ["origin", "u", "v"].every((key: string): boolean => {
      const field: "origin" | "u" | "v" = key as "origin" | "u" | "v";
      return frame[field].every((value: number, j: number): boolean =>
        Object.is(value, old.input.basis[field][j]),
      );
    }) &&
    old.charts.every((at: [number, number], k: number): boolean =>
      humanCalibratedValue(reader
        .point(at[0], at[1]))
        .every((value: number, j: number): boolean =>
          Object.is(value, old.parent[k]![j]),
        ),
    );
  const facing: number = oldLoop.centre.phase;
  const columns: IAutoMovieHumanF1NativeRoot.ILevelColumn[] = [];
  const shares: number[] = [];
  for (let k: number = 0; k < old.input.count; k++) {
    const c: number = (2 * Math.PI * k) / old.input.count;
    const ds: number = activeLoop.semi.stationMetres * 1000 * Math.cos(c);
    const dt: number =
      activeLoop.sense * activeLoop.semi.phaseRadians * Math.sin(c);
    const q0: number = oldLoop.shape?.[k] ?? 1;
    const reference: number = prepared.levels[k]!;
    const measured: typeof prepared.derivatives[number] = prepared.derivatives[k]!;
    const originalDerivative: number | null = measured.value;
    const observation: Record<string, unknown> = {
      source: parent.name,
      role: "parent",
      root: old.input.name,
      child: candidate.name,
      metric: prepared.metric,
      scale,
      frame,
      column: k,
      domain: reader.domain,
      stage: "q0",
      operation: "unqueried",
      q: q0,
      q0,
      ds,
      dt,
      reference,
      originalGq: originalDerivative,
      currentGq: "unavailable:not yet computed",
      address: "unavailable:not yet queried",
      initial: "unavailable:not yet computed",
      level: "unavailable:not yet computed",
      maximum: "unavailable:not yet computed",
      edge: "unavailable:not yet selected",
      bracket: "unavailable:not yet selected",
      edgeValue: "unavailable:not yet read",
      budget: "unavailable:not yet computed",
      actual: "unavailable:not yet read",
    };
    try {
      function at(q: number): [number, number] {
        return AutoMovieEngineConstruction.constructionPortAddress(
          oldLoop,
          c,
          q,
        );
      }
      function value(q: number, stage: string): number {
        observation.stage = stage;
        observation.q = q;
        observation.currentGq = "unavailable:not evaluated by Point0";
        observation.point = "unavailable:not yet read at this query";
        observation.gradient = "unavailable:not evaluated by Point0";
        observation.ray = "unavailable:not evaluated by Point0";
        const address: [number, number] = at(q);
        observation.address = address;
        observation.operation = "point";
        observation.level = "unavailable:not yet computed at this query";
        const point: AutoMovieVector3Tuple = humanCalibratedValue(reader.point(
          address[0],
          address[1],
        ));
        observation.point = point;
        observation.operation = "level";
        const result: number = field.value(point);
        observation.level = result;
        return result;
      }
      if (footprint !== undefined) {
        const q: number = footprint.shape?.[k] ?? 1;
        const address: [number, number] =
          AutoMovieEngineConstruction.constructionPortAddress(footprint, c, q);
        const jet: IAutoMovieSolidSurface.IJet = humanCalibratedValue(reader.jet(...address));
        const ray: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
          AutoMovieEngineSolidVector.scale(jet.u, ds),
          AutoMovieEngineSolidVector.scale(jet.v, dt),
        );
        const actual: number = field.value(jet.p);
        columns.push({
          originalShare: q0,
          share: q,
          reference,
          actual,
          signed: actual - reference,
          derivative: AutoMovieEngineSolidVector.dot(field.gradient(jet.p), ray),
          originalDerivative,
          bracket: null,
          method:
            "held attachment address evaluated on the corrected parent source",
        });
        shares.push(q);
        continue;
      }
      if (identity) {
        shares.push(q0);
        const actual: number = value(q0, "identity");
        columns.push({
          originalShare: q0,
          share: q0,
          reference,
          actual,
          signed: actual - reference,
          derivative: null,
          originalDerivative,
          bracket: null,
          method:
            "identical local source controls and caliper binding; no person selector or new branch admission",
        });
        continue;
      }
      if (!measured.success)
        throw new AggregateError(
          measured.errors,
          old.input.name + ": original radial branch derivative unavailable",
          { cause: measured },
        );
      if (originalDerivative === null || originalDerivative === 0)
        throw new Error(old.input.name + ": radial branch has no direction");
      const direction: number = Math.sign(originalDerivative);
      function derivative(
        q: number,
        stage: string,
      ): number {
        observation.stage = stage;
        observation.q = q;
        observation.currentGq = "unavailable:not yet computed";
        observation.level =
          "unavailable:derivative query does not evaluate F";
        observation.point = "unavailable:not yet read";
        observation.gradient = "unavailable:not yet computed";
        observation.ray = "unavailable:not yet computed";
        const address: [number, number] = at(q);
        observation.address = address;
        observation.operation = "point";
        const point: AutoMovieVector3Tuple = humanCalibratedValue(reader.point(
          address[0],
          address[1],
        ));
        observation.point = point;
        observation.operation = "physical2";
        const jet: IAutoMovieSolidSurface.IJet = humanCalibratedValue(reader.jet(
          address[0],
          address[1],
        ));
        const ray: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
          AutoMovieEngineSolidVector.scale(jet.u, ds),
          AutoMovieEngineSolidVector.scale(jet.v, dt),
        );
        observation.ray = ray;
        const gradient: AutoMovieVector3Tuple = field.gradient(point);
        observation.gradient = gradient;
        const g: number = AutoMovieEngineSolidVector.dot(gradient, ray);
        observation.currentGq = g;
        observation.operation = "original-direction-guard";
        if (Math.abs(g) === Infinity || direction * g <= 0)
          throw new Error(
            old.input.name +
              ": radial source branch loses its original derivative direction at column " +
              k,
          );
        return g;
      }
      const initial: number = value(q0, "q0");
      observation.initial = initial;
      const initialDerivative: number = derivative(q0, "q0");
      const budget: number =
        512 *
        Number.EPSILON *
        Math.max(1, Math.abs(initial), Math.abs(reference));
      observation.budget = budget;
      let q: number = q0;
      let bracket: readonly [number, number] | null = null;
      if (Math.abs(initial - reference) > budget) {
        if (
          oldLoop.centre.phase <= facing - Math.PI / 2 || oldLoop.centre.phase >= facing + Math.PI / 2
        )
          throw new Error(
            old.input.name +
              ": original chart pole is outside its root-facing source branch",
          );
        const phaseDomain: readonly [number, number] = [
          facing - Math.PI / 2,
          facing + Math.PI / 2,
        ];
        observation.phaseDomain = phaseDomain;
        const maximum: number = AutoMovieEngineConstruction.constructionPortRadialRange(
          oldLoop,
          c,
          reader.domain,
          phaseDomain,
          q0,
        );
        observation.maximum = maximum;
        if (Math.abs(maximum) === Infinity || maximum <= q0 || q0 <= 0)
          throw new Error(
            old.input.name +
              ": original radial control leaves the declared source branch",
          );
        const edge: number =
          direction * (initial - reference) > 0 ? 0 : maximum;
        observation.edge = edge;
        const edgeValue: number = value(edge, "edge");
        observation.edgeValue = edgeValue;
        if (
          Math.abs(edgeValue) === Infinity || (initial - reference) * (edgeValue - reference) > 0
        )
          throw new Error(
            old.input.name +
              ": no sign bracket on the original root-facing source ray at column " +
              k,
          );
        const lo: number = Math.min(q0, edge);
        const hi: number = Math.max(q0, edge);
        bracket = [lo, hi];
        observation.bracket = bracket;
        q = AutoMovieEngineMath.bracketedRoot(
          (trial: number): number => {
            return value(trial, "trial") - reference;
          },
          lo,
          hi,
          Number.EPSILON * Math.max(1, Math.abs(q0)),
          64,
        );
      }
      const actual: number = value(q, "final");
      observation.actual = actual;
      const finalDerivative: number =
        q === q0 ? initialDerivative : derivative(q, "final");
      if (
        Math.abs(q) === Infinity || q <= 0 || Math.abs(actual) === Infinity || Math.abs(actual - reference) > budget
      )
        throw new Error(
          old.input.name +
            ": radial source-level root fails its numeric postcheck at column " +
            k,
        );
      shares.push(q);
      columns.push({
        originalShare: q0,
        share: q,
        reference,
        actual,
        signed: actual - reference,
        derivative: finalDerivative,
        originalDerivative,
        bracket,
        method:
          "fixed original-side sign bracket in the actual source/phase domains; deterministic Illinois selection and final original-direction Gq/level postcheck; nearest root, connected branch and parameter homotopy are unverified",
      });
    } catch (error: unknown) {
      const reason: string =
        error instanceof Error ? error.message : String(error);
      throw new Error(
        reason +
          "; diagnostic=" +
          JSON.stringify(
            observation,
            (_key: string, value: unknown): unknown =>
              typeof value === "number" && Math.abs(value) === Infinity
                ? "infinite:" + String(value)
                : value,
          ),
        { cause: error },
      );
    }
  }
  const same: boolean = shares.every((q: number, k: number): boolean =>
    Object.is(q, oldLoop.shape?.[k] ?? 1),
  );
  return {
    loop: footprint ?? (same ? oldLoop : { ...oldLoop, shape: shares }),
    columns,
  };
}

/**
 * Current immutable native inputs; no other part or loft is built.
 */
interface IInput {
  /**
   * Shared original source calibration.
   */
  original: IAutoMovieHumanF1NativeRoot.ICalibration;
  /**
   * Reused original metric/derivative preparation.
   */
  prepared: IAutoMovieHumanF1NativeRoot.ILevelOriginal;
  /**
   * Current actual parent descriptor.
   */
  parent: IAutoMovieViewPart;
  /**
   * Its already prepared full source reader.
   */
  reader: IAutoMovieLoftViewFullSource.IReader;
  /**
   * Current independently generated child descriptor.
   */
  candidate: IAutoMovieViewPart;
  /**
   * Independent positive root-caliper ratios.
   */
  scale: readonly [number, number];
  /** Fixed attachment footprint on the corrected host. */
  footprint?: IAutoMovieConstructionPortLoop;
}
