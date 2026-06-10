// The product's payoff action (ADR-001): assemble every comment into the
// revision prompt and copy it to the clipboard in one click, with clear
// confirmation. Works from comment data alone — independent of painted
// highlights (ADR-002). Disabled when there are no comments to copy.

import { useEffect, useState } from "react";
import type { Comment } from "@shared/types";
import { buildPrompt } from "./buildPrompt";

export interface CopyButtonProps {
  /** Plan file name used in the prompt salutation. */
  planName: string;
  /** Comments for the current file version, in creation order. */
  comments: Comment[];
}

export function CopyButton({ planName, comments }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const disabled = comments.length === 0;

  // Clear the confirmation shortly after a successful copy.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async (): Promise<void> => {
    if (disabled) return;
    const prompt = buildPrompt(planName, comments);
    try {
      // localhost is a secure context, so clipboard access needs no permission
      // handling (TechSpec "Integration Points").
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    } catch {
      // Copy failed (e.g. denied/unavailable): leave confirmation off so the
      // user can retry rather than be told it succeeded.
      setCopied(false);
    }
  };

  return (
    <div className="copy-prompt">
      <button
        type="button"
        className="copy-prompt__button"
        onClick={handleCopy}
        disabled={disabled}
      >
        Copy revision prompt
      </button>
      {copied && (
        <span className="copy-prompt__confirmation" role="status">
          Copied to clipboard
        </span>
      )}
    </div>
  );
}
