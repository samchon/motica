/**
 * The options `automovie check` admits, written `--<name>`, as `parseArgs`
 * reads them; the command takes no other. Every text option is read as a
 * list so `readCheckOptions` can refuse a repeated single-value option.
 */
export const CHECK_OPTIONS: {
  readonly module: ITextListOption;
  readonly subject: ITextListOption;
  readonly only: ITextListOption;
  readonly require: ITextListOption;
  readonly run: ISwitchOption;
  readonly json: ISwitchOption;
} = {
  module: { type: "string", multiple: true },
  subject: { type: "string", multiple: true },
  only: { type: "string", multiple: true },
  require: { type: "string", multiple: true },
  run: { type: "boolean" },
  json: { type: "boolean" },
};

/** A text option that may repeat. */
interface ITextListOption {
  readonly type: "string";
  readonly multiple: true;
}

/** A switch. */
interface ISwitchOption {
  readonly type: "boolean";
}
