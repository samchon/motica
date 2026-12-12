import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";

/** Bind an authored frame target to the current frame scope. */
export type EntityStage = (binding: IEntityBinding) => IEntityReader;
