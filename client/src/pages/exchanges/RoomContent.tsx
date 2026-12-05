import { Fragment, type ReactNode } from "react";
import { Attachment } from "./Media";
import type { ExchangeMedia } from "./types";
import "./editor.css";

export function webLink(value: string) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function inlineText(text: string) {
  return text
    .split(/(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*\n]+\*\*)/g)
    .map((part, i) => {
      const link = /^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (link && webLink(link[2]))
        return (
          <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">
            {link[1]}
          </a>
        );
      if (/^\*\*[^*\n]+\*\*$/.test(part))
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      return part;
    });
}

export function BodyLayout({
  body,
  count,
  renderMedia,
}: {
  body: string;
  count: number;
  renderMedia: (index: number) => ReactNode;
}) {
  const used = new Set<number>();
  const parts: ReactNode[] = [];
  let start = 0;
  for (const match of body.matchAll(/\[\[media:(\d+)\]\]/g)) {
    const index = Number(match[1]) - 1;
    if (index < 0 || index >= count) continue;
    parts.push(
      <Fragment key={"text-" + match.index}>
        {inlineText(body.slice(start, match.index))}
      </Fragment>,
    );
    parts.push(
      <div className="ex-embed" key={"embed-" + match.index}>
        {renderMedia(index)}
      </div>,
    );
    used.add(index);
    start = match.index! + match[0].length;
  }
  parts.push(
    <Fragment key="last-text">{inlineText(body.slice(start))}</Fragment>,
  );
  for (let i = 0; i < count; i++)
    if (!used.has(i))
      parts.push(
        <div className="ex-embed" key={"tail-" + i}>
          {renderMedia(i)}
        </div>,
      );
  return <div className="ex-content selectable-text">{parts}</div>;
}
export function RoomContent({
  body,
  media,
}: {
  body: string;
  media: ExchangeMedia[];
}) {
  return (
    <BodyLayout
      body={body}
      count={media.length}
      renderMedia={(index) => <Attachment item={media[index]} index={index} />}
    />
  );
}
