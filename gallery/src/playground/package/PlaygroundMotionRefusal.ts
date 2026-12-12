import type { IAutoMovieMotionError } from "@automovie/interface";

/** Describe a motion finding for the editor. */
export namespace PlaygroundMotionRefusal {
  /** Describe a located finding using its authored correction. */
  export function describe(error: IAutoMovieMotionError): string {
    const anchor: string = [error.performer, error.act].filter(Boolean).join(".");
    const occurrence: string = error.instance === 0 ? "" : `#${error.instance}`;
    const place: string = anchor === "" ? "" : `${anchor}${occurrence} `;
    const feasible: string = error.feasible === null ? "" : ` Feasible values are ${error.expected}.`;
    return `${place}${error.axis}: ${error.reason}.${feasible} ${error.fix}`;
  }

}
