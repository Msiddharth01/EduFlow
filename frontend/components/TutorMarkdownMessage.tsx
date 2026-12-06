'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface TutorMarkdownMessageProps {
  content: string;
  className?: string;
}

export default function TutorMarkdownMessage({ content, className = '' }: TutorMarkdownMessageProps) {
  if (!content) return null;

  return (
    <div className={`prose-tutor text-xs leading-relaxed ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-bold text-slate-900 dark:text-white">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-slate-800 dark:text-slate-200">{children}</em>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 my-2 space-y-1.5 marker:text-[var(--primary)]">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 my-2 space-y-1.5 marker:text-[var(--primary)] font-medium">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
          h1: ({ children }) => (
            <h1 className="text-sm font-bold mt-3 mb-1.5 text-slate-900 dark:text-white">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-xs font-bold uppercase tracking-wider mt-2.5 mb-1 text-slate-900 dark:text-white">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-xs font-bold mt-2 mb-1 text-[var(--primary)]">{children}</h3>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[var(--primary)] pl-3 my-2 italic text-[var(--text-muted)] bg-[var(--bg-card)]/50 py-1 rounded-r">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-2.5 border-[var(--border-color)]" />,
          code: ({ className: codeClassName, children, ...props }) => {
            const isInline = !codeClassName && typeof children === 'string' && !children.includes('\n');
            if (isInline) {
              return (
                <code
                  className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-slate-200/70 dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-semibold border border-slate-300/60 dark:border-slate-700"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return (
              <pre className="p-3 my-2 rounded-lg bg-slate-950 text-slate-100 overflow-x-auto text-[11px] font-mono leading-relaxed border border-slate-800 shadow-xs">
                <code {...props}>{children}</code>
              </pre>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)]">
              <table className="w-full text-[11px] border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)]">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="p-2 font-bold text-left text-[var(--text-main)] border-r border-[var(--border-color)] last:border-r-0">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="p-2 border-t border-[var(--border-color)] border-r last:border-r-0 text-[var(--text-secondary)]">
              {children}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
