import React from "react";
import { Link } from "react-router-dom";
import { parseMarkdownBlocks, type InlineSegment } from "@/lib/blogMarkdown";

interface BlogContentRendererProps {
  content: string;
}

const renderInlineSegments = (segments: InlineSegment[], keyPrefix: string) =>
  segments.map((seg, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (seg.type) {
      case "text":
        return <React.Fragment key={key}>{seg.text}</React.Fragment>;
      case "strong":
        return (
          <strong key={key} className="font-semibold text-foreground">
            {seg.text}
          </strong>
        );
      case "em":
        return (
          <em key={key} className="italic text-foreground/90">
            {seg.text}
          </em>
        );
      case "code":
        return (
          <code
            key={key}
            className="px-1.5 py-0.5 rounded bg-secondary text-primary font-mono text-xs sm:text-sm border border-border/50"
          >
            {seg.text}
          </code>
        );
      case "link": {
        const isInternal = seg.href.startsWith("/") || seg.href.startsWith("#");
        if (isInternal) {
          return (
            <Link
              key={key}
              to={seg.href}
              className="text-primary hover:text-primary/80 underline underline-offset-4 decoration-primary/50 font-medium transition-colors"
            >
              {seg.text}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80 underline underline-offset-4 decoration-primary/50 font-medium transition-colors"
          >
            {seg.text}
          </a>
        );
      }
    }
  });

export const BlogContentRenderer: React.FC<BlogContentRendererProps> = ({ content }) => {
  const blocks = React.useMemo(() => parseMarkdownBlocks(content), [content]);

  return (
    <div className="space-y-6 text-foreground/90 leading-relaxed text-base sm:text-[17px]">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "hr":
            return <hr key={idx} className="border-border/50 my-8" />;

          case "heading": {
            if (block.level === 2) {
              return (
                <h2
                  key={idx}
                  id={block.id}
                  className="scroll-mt-24 text-2xl sm:text-3xl font-bold text-foreground pt-6 pb-1 border-b border-border/30"
                >
                  {block.text}
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3
                  key={idx}
                  id={block.id}
                  className="scroll-mt-24 text-xl sm:text-2xl font-bold text-primary pt-3"
                >
                  {block.text}
                </h3>
              );
            }
            return (
              <h4
                key={idx}
                id={block.id}
                className="scroll-mt-24 text-lg font-semibold text-foreground pt-2"
              >
                {block.text}
              </h4>
            );
          }

          case "paragraph":
            return (
              <p key={idx} className="text-muted-foreground leading-7 sm:leading-8">
                {renderInlineSegments(block.segments, `p-${idx}`)}
              </p>
            );

          case "list": {
            const ListTag = block.ordered ? "ol" : "ul";
            return (
              <ListTag
                key={idx}
                className={`space-y-2.5 pl-6 text-muted-foreground ${
                  block.ordered ? "list-decimal" : "list-disc marker:text-primary"
                }`}
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="leading-7 pl-1">
                    {renderInlineSegments(item, `li-${idx}-${itemIdx}`)}
                  </li>
                ))}
              </ListTag>
            );
          }

          case "blockquote":
            return (
              <blockquote
                key={idx}
                className="border-l-4 border-primary bg-card/70 rounded-r-xl px-5 py-4 my-6 italic text-foreground/90 space-y-2"
              >
                {block.lines.map((line, lIdx) => (
                  <p key={lIdx} className="leading-7">
                    {renderInlineSegments(line, `bq-${idx}-${lIdx}`)}
                  </p>
                ))}
              </blockquote>
            );

          case "table":
            return (
              <div
                key={idx}
                className="my-6 w-full overflow-x-auto rounded-xl border border-border/60 bg-card/60 shadow-sm"
              >
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-secondary/70 border-b border-border/60">
                      {block.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="px-4 py-3 font-bold text-primary whitespace-nowrap"
                        >
                          {renderInlineSegments(header, `th-${idx}-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-secondary/30 transition-colors">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-3 text-muted-foreground align-top">
                            {renderInlineSegments(cell, `td-${idx}-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case "image":
            return (
              <figure key={idx} className="my-8 space-y-2">
                <div className="overflow-hidden rounded-2xl border border-border/50 bg-card">
                  <img
                    src={block.src}
                    alt={block.alt}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto object-cover max-h-[540px]"
                  />
                </div>
                {block.caption && (
                  <figcaption className="text-xs sm:text-sm text-center text-muted-foreground italic">
                    {block.caption}
                  </figcaption>
                )}
              </figure>
            );

          case "video":
            return (
              <div
                key={idx}
                className="my-8 aspect-video w-full overflow-hidden rounded-2xl border border-border/60 bg-black shadow-lg"
              >
                <iframe
                  src={block.embedUrl}
                  title={block.title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            );
        }
      })}
    </div>
  );
};
