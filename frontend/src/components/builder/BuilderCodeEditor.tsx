"use client";

import { useCallback, useMemo, useRef } from "react";

function highlightTypeScript(source: string): string {
  const escaped = source
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped
    .replace(/(\/\/.*$)/gm, '<span class="text-[#848e9c]">$1</span>')
    .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="text-[#848e9c]">$1</span>')
    .replace(
      /\b(export|const|let|function|return|import|from|type|interface|async|await)\b/g,
      '<span class="text-[#c792ea]">$1</span>',
    )
    .replace(
      /\b(overlay|pane|signalBuy|signalSell|markLine|markArea|ema|sma|rsi|atr|roc|stddev|bbUpper|bbLower|macd|macdSignal|macdHist)\b/g,
      '<span class="text-[#82aaff]">$1</span>',
    )
    .replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/g, '<span class="text-[#c3e88d]">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="text-[#f78c6c]">$1</span>');
}

interface BuilderCodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export function BuilderCodeEditor({ value, onChange, placeholder }: BuilderCodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLPreElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);

  const lines = useMemo(() => {
    const count = value.split("\n").length;
    return Array.from({ length: Math.max(1, count) }, (_, index) => index + 1);
  }, [value]);

  const highlighted = useMemo(() => highlightTypeScript(value.endsWith("\n") ? `${value} ` : value), [value]);

  const syncScroll = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) {
      return;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
  }, []);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <div className="flex h-full min-h-0">
        <pre
          ref={gutterRef}
          aria-hidden
          className="hide-scrollbar shrink-0 overflow-hidden border-r border-[#1e222d] bg-black/20 py-4 pl-3 pr-2 text-right font-mono text-[13px] leading-6 text-[#5c6470] select-none"
        >
          {lines.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </pre>
        <div className="relative min-h-0 min-w-0 flex-1">
          <pre
            ref={highlightRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-6 text-[#eaecef]"
            dangerouslySetInnerHTML={{ __html: highlighted }}
          />
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onScroll={syncScroll}
            spellCheck={false}
            placeholder={placeholder}
            className="relative z-[1] min-h-0 h-full w-full resize-none bg-transparent p-4 font-mono text-[13px] leading-6 text-transparent caret-[#eaecef] outline-none placeholder:text-[#848e9c]"
          />
        </div>
      </div>
    </div>
  );
}
