"use client";

import { useState } from "react";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/Button/Button";
import { showToast } from "@/hooks/useToast";

type CopyButtonProps = { text: string; label: string; variant?: ButtonVariant; size?: ButtonSize };

const CopyButton = ({ text, label, variant = "outline", size = "m" }: CopyButtonProps) => {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      // e.g. the browser blocked clipboard access
      () => showToast("generic.error"),
    );
  return (
    <Button
      variant={variant}
      size={size}
      onClick={copy}
      leadingIcon={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
    >
      {copied ? "Copied" : label}
    </Button>
  );
};

export default CopyButton;
