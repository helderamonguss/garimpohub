"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Mantém a conversa ancorada na mensagem mais recente sem sequestrar o
 * scroll da página inteira.
 */
export function ChatScroll({
  lastMessageId,
  children,
}: {
  lastMessageId: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lastMessageId]);

  return (
    <div
      ref={ref}
      className="max-h-[62vh] space-y-4 overflow-y-auto rounded-2xl border border-line bg-sand/40 p-4"
    >
      {children}
    </div>
  );
}
