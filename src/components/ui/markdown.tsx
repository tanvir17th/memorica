import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";

/**
 * Renders CMS Markdown (event write-ups). react-markdown builds React elements and ignores
 * raw HTML, so content cannot inject scripts or markup. Headings start at h2 (the page owns h1).
 */
const components: Components = {
  h1: ({ children }) => <h2 className="mt-8 font-display text-3xl text-brand-navy">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-8 font-display text-3xl text-brand-navy">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-6 font-display text-2xl text-brand-navy">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-6 text-lg font-semibold text-brand-navy">{children}</h4>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-6">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="border-l-4 border-brand-lilac pl-4 italic text-gray-500">{children}</blockquote>,
  strong: ({ children }) => <strong className="font-semibold text-gray-800">{children}</strong>,
  hr: () => <hr className="my-8 border-gray-200" />,
  a: ({ href = "", children }) =>
    href.startsWith("/") ? (
      <Link href={href} className="font-medium text-brand-violet underline underline-offset-2">{children}</Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-brand-violet underline underline-offset-2">{children}</a>
    ),
  // Images belong in the event's media gallery, where they get Cloudinary sizing and alt text.
  img: () => null,
};

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}
