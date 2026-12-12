import type {
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { formatHumanRefusal } from "./formatHumanRefusal";
import { toHumanMotionError } from "./toHumanMotionError";
import type { IHumanMotionAbortPlace } from "./IHumanMotionAbortPlace";
import type { IHumanMotionAbortProps } from "./IHumanMotionAbortProps";

const ABORT: unique symbol = Symbol("human motion preparation");

/** Private transport while unwinding a preparation with no usable stage value. */
export interface HumanMotionAbort extends IAutoMovieMotionError {
  readonly [ABORT]: true;
  readonly structural: boolean;
  readonly findings?: readonly IHumanMotionAbortFinding[];
  readonly name: string;
  readonly message: string;
  toString(): string;
  locate(where: IHumanMotionAbortPlace): HumanMotionAbort;
}

/** An independent law finding with its displayed witness, when known. */
export interface IHumanMotionAbortFinding {
  readonly refusal: HumanMotionAbort;
  readonly time?: number;
  readonly point?: IAutoMovieVector3;
}

/** Carry a finding to its preparation, with an Error for structural corruption. */
export function createHumanMotionAbort(props: IHumanMotionAbortProps): HumanMotionAbort {
  return build(props, undefined);
}

/** Preserve each independent finding while leaving an incomplete stage. */
export function createHumanMotionAborts(findings: readonly IHumanMotionAbortFinding[]): HumanMotionAbort {
  const first: IHumanMotionAbortFinding | undefined = findings[0];
  if (first === undefined) throw new Error("An incomplete motion stage needs a finding.");
  return build(
    { ...first.refusal, structural: findings.some(({ refusal }) => refusal.structural) },
    findings,
  );
}

/** Recognize only a signal emitted by a human motion preparation. */
export function isHumanMotionAbort(value: unknown): value is HumanMotionAbort {
  return typeof value === "object" && value !== null && ABORT in value;
}

function build(
  props: IHumanMotionAbortProps,
  findings: readonly IHumanMotionAbortFinding[] | undefined,
): HumanMotionAbort {
  const finding: IAutoMovieMotionError = toHumanMotionError(props);
  const structural: boolean = props.structural === true;
  const abort: HumanMotionAbort = {
    ...finding,
    [ABORT]: true,
    structural,
    ...(findings === undefined ? {} : { findings }),
    name: "HumanRefusal",
    get message(): string {
      return formatHumanRefusal(finding);
    },
    toString(): string {
      return `${this.name}: ${this.message}`;
    },
    locate(where: IHumanMotionAbortPlace): HumanMotionAbort {
      if (findings !== undefined)
        return createHumanMotionAborts(findings.map((item) => ({
          ...item,
          refusal: item.refusal.locate(where),
        })));
      const performer: string = finding.performer || where.performer;
      const act: string = finding.act || where.act;
      const instance: number = finding.instance || where.instance;
      return performer === finding.performer && act === finding.act && instance === finding.instance
        ? this
        : createHumanMotionAbort({ ...props, performer, act, instance });
    },
  };
  return structural ? Object.assign(new Error(abort.message, { cause: finding }), abort) : abort;
}
