import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieConstraintError,
  IAutoMovieMark,
} from "@automovie/interface";
import { AutoMovieRenderDraw } from "@automovie/render";

import type { IInspectorLive } from "./IInspectorLive";
import { inspectInspectorRequest } from "./inspectInspectorRequest";

/**
 * Install a request's inspection on the mount's subject.
 *
 * The inspection carries the placed second's marks. When the scene refuses it,
 * the applied request is installed again, so the preceding inspection stays in
 * force, and the refusal goes to `refused`.
 *
 * @param props The mount's live state, the request, the placed second, its
 *   trail marks and the refusal handler.
 * @returns Whether the request's own inspection was installed.
 */
export function installInspectorRequest(
  props: IInstallInspectorRequestProps,
): boolean {
  const { now }: typeof props = props;
  const readMarks: typeof now.readMarks =
    props.request.inspection === now.applied.inspection
      ? now.readMarks
      : AutoMovieRenderDraw.prepareInspectionMarks(
          now.instance,
          props.request.inspection,
          props.reportMarkFindings,
        );
  const marks: readonly IAutoMovieMark[] | undefined = readMarks?.(
    props.seconds,
  );
  function install(
    request: IAutoMovieCapturePlanRequest,
    supplied: readonly IAutoMovieMark[] | undefined,
  ): void {
    now.inspection = inspectInspectorRequest({
      instance: now.instance,
      renderer: now.renderer,
      request,
      marks:
        props.trailMarks === undefined
          ? supplied
          : [...(supplied ?? []), ...props.trailMarks],
    });
  }
  try {
    install(props.request, marks);
    now.readMarks = readMarks;
    return true;
  } catch (error) {
    const shared: boolean =
      readMarks === now.readMarks ||
      (now.instance.prepareMarks === undefined && marks !== undefined);
    install(now.applied, shared ? marks : now.readMarks?.(props.seconds));
    props.refused(error);
    return false;
  }
}

interface IInstallInspectorRequestProps {
  /**
   * The mount's live state, whose inspection this replaces.
   */
  now: Pick<
    IInspectorLive,
    "instance" | "renderer" | "applied" | "readMarks" | "inspection"
  >;

  /**
   * The request to install.
   */
  request: IAutoMovieCapturePlanRequest;

  /**
   * The placed second, whose marks the inspection draws.
   */
  seconds: number;

  /** World trail marks at the same settled second. */
  trailMarks?: readonly IAutoMovieMark[];

  /** Observe original mark failures alongside the marks that were placed. */
  reportMarkFindings?: (findings: readonly IAutoMovieConstraintError[]) => void;

  /**
   * Told the refusal's error when the request is refused.
   */
  refused: (error: unknown) => void;
}
