import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { contact as humanSupportFrameContact } from "../carrier-support/human-support-frame/contact";
import { personContactSupport } from "../law/personContactSupport";
import type { IFootCommandFrame } from "./IFootCommandFrame";

/** Bind a foot's existing support as a live input when it has a scene frame. */
export function prepareFootCommandFrame(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  command: "bounce" | "slide",
  start: number,
): IAutoMovieResult<IFootCommandFrame, IAutoMovieMotionError, null> {
  const support: IAutoMovieMotionHumanContactWindow.ISupport =
    humanSupportFrameContact(context, `${side}Foot`);
  if (support.kind === "ground") return { success: true, value: { support } };
  let target: IAutoMovieMotionFrameTarget;
  if (support.kind === "prop")
    target = support.point === undefined
      ? { type: "root", entity: support.subject }
      : { type: "site", entity: support.subject, site: support.point };
  else {
    const site: ReturnType<typeof personContactSupport> = personContactSupport(
      support,
    );
    target = site.type === "bone"
      ? { type: "link", entity: support.subject, link: site.bone }
      : { type: "site", entity: support.subject, site: site.region };
  }
  const at: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, { target });
  // Bounce starts from the entry ankle. Slide starts from the displayed foot.
  const opened: ReturnType<typeof at> = at(command === "bounce" ? 0 : start);
  if (!opened.success) return opened;
  const value: IFootCommandFrame = {
    support,
    input: { name: `foot.${command} ${side} ${start}`, target },
    opening: opened.value,
    ...(command === "slide" ? { at } : {}),
  };
  return { ...opened, value };
}
