import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieSceneCollision,
} from "@automovie/interface";

import type { ISweptCollisionBudget } from "./ISweptCollisionBudget";
import type { ISweptCollisionCell } from "./ISweptCollisionCell";

/**
 * The cells, windows, groups, budget and report sinks of one layer.
 */
export interface IObserveSweptCollisionProps {
  /**
   * Certified cells, or undefined when the source supplies none.
   */
  readonly sweeps: readonly ISweptCollisionCell[] | undefined;
  /**
   * The layer's named windows.
   */
  readonly allowances: readonly IAutoMovieSceneCollision.IAllowance[];
  /** Role contact bounds in film seconds. Each cell supplies its local offset. */
  readonly filmContactAllowances?: readonly IAutoMovieSceneCollision.IAllowance[] | undefined;
  /**
   * The parts collected for the frame, including their managed groups.
   */
  readonly parts: readonly IAutoMovieSceneCollision.IPart[];
  /**
   * The parts each collected part never collides with, both ways: the pairs
   * jointed bodies declared (`collectCollisionParts`' `exclusions`).
   */
  readonly exclusions: ReadonlyMap<string, ReadonlySet<string>>;
  /**
   * The give two collected parts share, metres
   * (`collectCollisionParts.give`): their jointed body's when one owns
   * both, zero otherwise.
   */
  readonly give: (first: string, second: string) => number;
  /**
   * Interval work the frame may still spend.
   */
  readonly budget: ISweptCollisionBudget;
  /**
   * The layer's coverage key builder.
   */
  readonly key: (...parts: string[]) => string;
  /**
   * The layer's coverage sink; `required` overrides the layer's requirement.
   */
  readonly report: (
    identity: string,
    status: "checked" | IAutoMovieInspectionDiagnostics.IUnperformedCoverage["type"],
    reason: string,
    required?: boolean,
    location?: Pick<IAutoMovieInspectionDiagnostics.ICoverage, "paths" | "basis">,
  ) => void;
  /**
   * The frame's finding sink.
   */
  readonly findings: IAutoMovieInspectionDiagnostics.IFinding[];
  /**
   * The layer's shot path, when known.
   */
  readonly shotPath?: string;
}
