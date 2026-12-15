"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Copies the absolute public URL for a form slug path like `/f/my-form`. */
export function CopyPublicUrl({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void copy()}
      aria-live="polite"
    >
      {copied ? (
        <>
          <Check data-icon="inline-start" aria-hidden="true" />
          Copied
        </>
      ) : (
        <>
          <Copy data-icon="inline-start" aria-hidden="true" />
          Copy link
        </>
      )}
    </Button>
  );
}
