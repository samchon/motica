import type { IHumanBodyFrameReader } from "./IHumanBodyFrameReader";
import type { IHumanPropFrameReader } from "./IHumanPropFrameReader";

/** A performer supplies its rig for name resolution, a prop its material sites. */
export type IHumanFrameEntityReader = IHumanBodyFrameReader | IHumanPropFrameReader;
