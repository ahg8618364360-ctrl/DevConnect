import { Fragment, useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { parseMarkdownDocument, type InlineNode, type MarkdownBlock } from '../lib/markdown';
import { TOKEN_COLOR_CLASS, tokenizeCodeBlock } from '../lib/syntaxHighlight';

interface MarkdownArticleProps {
  content: string;
}

function renderInlineNodes(nodes: InlineNode[], keyPrefix: string) {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case 'text':
        return <Fragment key={key}>{node.text}</Fragment>;
      case 'code':
        return (
          <code
            key={key}
            className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-[#0A192F]"
          >
            {node.text}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-[#0F172A]">
            {renderInlineNodes(node.children, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {renderInlineNodes(node.children, key)}
          </em>
        );
      case 'strike':
        return (
          <del key={key} className="text-slate-500 line-through">
            {renderInlineNodes(node.children, key)}
          </del>
        );
      case 'link': {
        const isExternal = node.href.startsWith('http://') || node.href.startsWith('https://');
        return (
          <a
            key={key}
            href={node.href}
            {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="font-medium text-[#1E3A8A] underline decoration-blue-300 underline-offset-2 transition-colors hover:text-blue-700"
          >
            {node.label}
          </a>
        );
      }
    }
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const tokens = tokenizeCodeBlock(code, language);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-slate-800 bg-[#0A192F] shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-4 py-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-300 uppercase">
          <Terminal className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>{language || 'code'}</span>
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-slate-100">
        <code>
          {tokens.map((token, index) => (
            <span key={index} className={TOKEN_COLOR_CLASS[token.kind]}>
              {token.value}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderBlock(block: MarkdownBlock, index: number) {
  const key = `block-${index}`;
  switch (block.type) {
    case 'heading': {
      const classes = {
        1: 'mt-8 mb-4 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl',
        2: 'mt-7 mb-3 border-b border-slate-200 pb-2 text-xl font-bold tracking-tight text-[#0F172A]',
        3: 'mt-6 mb-2.5 text-lg font-semibold text-[#0F172A]',
        4: 'mt-5 mb-2 text-base font-semibold text-[#0F172A]',
      }[block.level];
      const Tag = `h${block.level}` as const;
      return (
        <Tag key={key} className={classes}>
          {renderInlineNodes(block.children, key)}
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p key={key} className="my-4 text-[15px] leading-7 text-slate-700">
          {renderInlineNodes(block.children, key)}
        </p>
      );
    case 'code':
      return <CodeBlock key={key} language={block.language} code={block.code} />;
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-5 rounded-r-lg border-l-4 border-[#1E3A8A] bg-slate-50 py-2.5 pr-4 pl-4 text-sm italic text-slate-700"
        >
          {block.lines.map((line, lineIndex) => (
            <p key={`${key}-${lineIndex}`} className="my-1 leading-6">
              {renderInlineNodes(line, `${key}-${lineIndex}`)}
            </p>
          ))}
        </blockquote>
      );
    case 'list': {
      const ListTag = block.ordered ? 'ol' : 'ul';
      return (
        <ListTag
          key={key}
          className={`my-4 space-y-1.5 pl-6 text-[15px] leading-7 text-slate-700 ${
            block.ordered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {block.items.map((item, itemIndex) => (
            <li key={`${key}-${itemIndex}`}>{renderInlineNodes(item, `${key}-${itemIndex}`)}</li>
          ))}
        </ListTag>
      );
    }
    case 'table':
      return (
        <div key={key} className="my-5 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                {block.headers.map((header, cellIdx) => (
                  <th key={`${key}-h-${cellIdx}`} className="border-b border-slate-200 px-4 py-2.5">
                    {renderInlineNodes(header, `${key}-h-${cellIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {block.rows.map((row, rowIdx) => (
                <tr key={`${key}-r-${rowIdx}`} className="hover:bg-slate-50/60">
                  {row.map((cell, cellIdx) => (
                    <td
                      key={`${key}-r-${rowIdx}-c-${cellIdx}`}
                      className="px-4 py-2.5 text-slate-700"
                    >
                      {renderInlineNodes(cell, `${key}-r-${rowIdx}-c-${cellIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'hr':
      return <hr key={key} className="my-7 border-slate-200" />;
  }
}

export function MarkdownArticle({ content }: MarkdownArticleProps) {
  const blocks = parseMarkdownDocument(content);
  return <div className="markdown-article">{blocks.map(renderBlock)}</div>;
}
