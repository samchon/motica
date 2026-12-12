import type { PhysicalContactTargetRowList } from "./PhysicalContactTargetRowList";

export type BindSelfRow = (key: (bone: string) => string) => PhysicalContactTargetRowList;
