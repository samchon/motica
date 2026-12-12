import type { IVoiceInputBinding } from "./IVoiceInputBinding";
import type { IVoiceMountedBinding } from "./IVoiceMountedBinding";

/** The reference used by both hands on the instrument. */
export type IVoiceTrackBinding = IVoiceInputBinding | IVoiceMountedBinding;
