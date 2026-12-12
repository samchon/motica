import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanBoardSites } from "./IHumanBoardSites";
import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";
import { prepareHumanBoardSites } from "./prepareHumanBoardSites";
import { readHumanFrameProp } from "./readHumanFrameProp";

/** Bind the board's sole sites once before reading their displayed frames. */
export function prepareReferenceBoardBindings(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "prop"> & {
    entry: { feet: Record<"left" | "right", { ankle: IAutoMovieVector3 }> };
  },
  props: Pick<IAutoMovieMotionHumanFrame.IBindingProps, "board">,
): (t: number) => IAutoMovieMotionHumanFrame.IBindingResult {
  const offset: number = context.offset;
  type Bindings = (t: number) => IAutoMovieMotionHumanFrame.IBindingResult;
  const bind: () => Bindings = prepareFirstHumanBinding((): Bindings => {
    const board: IAutoMovieMotionHumanPropReader | undefined =
      readHumanFrameProp(context, props.board);
    if (board === undefined)
      return (t: number): IAutoMovieMotionHumanFrame.IBindingResult =>
        humanValidationFailure(context, [{
          kind: "participant",
          axis: "board",
          value: props.board,
          feasible: null,
          reason: `the performance has no board named ${props.board}`,
          fix: "name the board the performer rides",
        }], t);
    const missing: string[] = [];
    const read: ReturnType<typeof prepareHumanBoardSites> = prepareHumanBoardSites(board, "frontBinding", "rearBinding", missing);
    if (read === undefined)
      return (t: number): IAutoMovieMotionHumanFrame.IBindingResult =>
        humanValidationFailure(context, missing.map((site: string): IHumanMotionAbortProps => ({
          kind: "affordance",
          axis: `board.${site}`,
          value: props.board,
          reason: `${props.board} has no ${site} binding site`,
          fix: `use a board with a ${site} site`,
        })), t);
    const entry: ReturnType<typeof read> = read(offset);
    if (!entry.success) return (): IAutoMovieMotionHumanFrame.IBindingResult => entry;
    const feet: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      context.entry.feet.left.ankle,
      context.entry.feet.right.ankle,
    );
    const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      entry.value.first.position,
      entry.value.second.position,
    );
    const leftFront: boolean = feet.x * span.x + feet.z * span.z >= 0;
    return (t: number): IAutoMovieMotionHumanFrame.IBindingResult => {
      const sampled: typeof entry | ReturnType<NonNullable<typeof read>> =
        t === 0 ? entry : withContactWarnings(read(offset + t), entry);
      if (!sampled.success) return sampled;
      const { first: front, second: rear }: IHumanBoardSites = sampled.value;
      const left: IAutoMovieRigidTransform = leftFront ? front : rear;
      const right: IAutoMovieRigidTransform = leftFront ? rear : front;
      return {
        ...sampled,
        value: {
          left: { position: { ...left.position }, rotation: { ...left.rotation } },
          right: { position: { ...right.position }, rotation: { ...right.rotation } },
          bite: undefined,
        },
      };
    };
  });
  return (t: number): IAutoMovieMotionHumanFrame.IBindingResult => bind()(t);
}
