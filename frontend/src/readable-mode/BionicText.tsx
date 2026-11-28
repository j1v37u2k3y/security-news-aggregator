/**
 * Render a plain string with the bionic-reading transform applied — but only
 * when the reader has turned bionic on. When it is off (the default), this
 * renders the raw string unchanged, so output is identical to not using the
 * component at all.
 *
 * Use this ONLY for prose (titles, summaries, action text). Never wrap code,
 * URLs, badges, CVE/severity chips, or timestamps — the leading `<b>` is
 * presentational (not `<strong>`: this is not emphasis) and the word stays one
 * selectable, screen-reader-friendly unit.
 */
import { Fragment } from "react";
import { bionicize } from "./bionic";
import { useReadableMode } from "./ReadableModeContext";

interface BionicTextProps {
  text: string;
}

export function BionicText({ text }: BionicTextProps) {
  const { state } = useReadableMode();

  if (!state.bionic) {
    return <>{text}</>;
  }

  const parts = bionicize(text);

  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part.lead ? <b className="rm-bionic">{part.lead}</b> : null}
          {part.rest}
        </Fragment>
      ))}
    </>
  );
}
