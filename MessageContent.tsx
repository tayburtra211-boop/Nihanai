import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { detectBengali } from '../lib/capabilities';

interface MessageContentProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#11162C] dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-violet-100 px-1.5 py-0.5 font-mono text-[0.86em] text-violet-900 dark:bg-[#1a2448] dark:text-violet-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-violet-300/20 bg-[#0b1024] dark:border-violet-300/15 dark:bg-[#060a18]">
      <div className="flex items-center justify-between border-b border-violet-300/10 bg-[#121938] px-3 py-1.5 dark:bg-[#0d132b]">
        <span className="font-mono text-[11px] text-violet-200/80">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-[28px] items-center gap-1.5 rounded-md px-2 text-[11px] text-violet-200 transition-colors hover:bg-violet-500/20"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12.5px] leading-relaxed text-violet-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MessageContent({ content }: MessageContentProps) {
  const isBn = detectBengali(content);

  // Split out fenced code blocks safely
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className={`space-y-2 text-[15px] leading-relaxed text-[#1E2440] dark:text-[#E7ECFF] ${isBn ? 'font-bengali' : ''}`}>
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner;
          return <CodeBlock key={segIdx} code={code} lang={lang} />;
        }

        const lines = segment.split('\n');
        const blocks: React.ReactNode[] = [];
        let listItems: string[] = [];
        let orderedItems: string[] = [];

        const flushLists = (keyPrefix: string) => {
          if (listItems.length > 0) {
            blocks.push(
              <ul key={`${keyPrefix}-ul`} className="ml-5 list-disc space-y-1 marker:text-violet-400">
                {listItems.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ul>
            );
            listItems = [];
          }
          if (orderedItems.length > 0) {
            blocks.push(
              <ol key={`${keyPrefix}-ol`} className="ml-5 list-decimal space-y-1 marker:text-violet-400">
                {orderedItems.map((item, i) => (
                  <li key={i}>{renderInline(item)}</li>
                ))}
              </ol>
            );
            orderedItems = [];
          }
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trim();
          const key = `${segIdx}-${lineIdx}`;

          if (!line) {
            flushLists(key);
            return;
          }

          if (line.startsWith('### ')) {
            flushLists(key);
            blocks.push(
              <h4 key={key} className="pt-1 text-[15px] font-semibold text-white">
                {renderInline(line.slice(4))}
              </h4>
            );
            return;
          }
          if (line.startsWith('## ')) {
            flushLists(key);
            blocks.push(
              <h3 key={key} className="pt-1 text-base font-semibold text-white">
                {renderInline(line.slice(3))}
              </h3>
            );
            return;
          }
          if (/^[-*•]\s+/.test(line)) {
            if (orderedItems.length > 0) flushLists(key);
            listItems.push(line.replace(/^[-*•]\s+/, ''));
            return;
          }
          if (/^\d+\.\s+/.test(line)) {
            if (listItems.length > 0) flushLists(key);
            orderedItems.push(line.replace(/^\d+\.\s+/, ''));
            return;
          }

          flushLists(key);
          blocks.push(
            <p key={key} className="whitespace-pre-wrap break-words">
              {renderInline(rawLine)}
            </p>
          );
        });

        flushLists(`${segIdx}-end`);
        return <div key={segIdx} className="space-y-2">{blocks}</div>;
      })}
    </div>
  );
}
