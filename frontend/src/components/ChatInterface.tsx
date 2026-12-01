"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import type { ChatMessage } from "@/lib/api";
import { CitationBadge } from "./CitationBadge";

interface ChatInterfaceProps {
  messages: ChatMessage[];
  documentCount: number;
  selectedDocCount: number;
  isSending: boolean;
  chatError: string | null;
  onSendMessage: (question: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
}

const SUGGESTED_PROMPTS = [
  "Summarize the key takeaways across the uploaded documents.",
  "What are the main findings or conclusions mentioned?",
  "List any important dates, numbers, or action items.",
];

export function ChatInterface({
  messages,
  documentCount,
  selectedDocCount,
  isSending,
  chatError,
  onSendMessage,
  onClearHistory,
}: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const submitQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending || documentCount === 0) return;
    setInput("");
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion(input);
    }
  };

  return (
    <div className="flex flex-1 flex-col min-h-0 bg-slate-50">
      {/* Sub-header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 py-2.5 text-xs text-slate-600">
        <span>
          {documentCount === 0
            ? "Upload PDFs in the sidebar to begin"
            : selectedDocCount > 0
              ? `Asking across ${selectedDocCount} selected document${selectedDocCount === 1 ? "" : "s"}`
              : `Asking across all ${documentCount} uploaded document${documentCount === 1 ? "" : "s"}`}
        </span>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            disabled={isSending}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                Ask questions about your PDFs
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                {documentCount === 0
                  ? "Upload one or more PDF documents in the left panel. Agentic Harness extracts text by page, indexes chunks in pgvector, and answers with citations."
                  : "Your documents are indexed and ready. Ask a question below or pick a starter prompt."}
              </p>

              {documentCount > 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitQuestion(prompt)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.role === "assistant" &&
                    msg.citations &&
                    msg.citations.length > 0 && (
                      <div className="mt-3 border-t border-slate-100 pt-2.5">
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Sources
                        </p>
                        <div className="space-y-1.5">
                          {msg.citations.map((citation, idx) => (
                            <CitationBadge
                              key={`${msg.id}-${citation.documentId}-${citation.pageNumber}-${idx}`}
                              citation={citation}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                </div>

                {msg.role === "user" && (
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {isSending && (
            <div className="flex gap-3 justify-start">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Searching documents and generating answer...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3.5">
        <div className="mx-auto max-w-3xl">
          {chatError && (
            <div className="mb-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(input);
            }}
            className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white p-2 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20"
          >
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={documentCount === 0 || isSending}
              placeholder={
                documentCount === 0
                  ? "Upload at least one PDF to ask a question..."
                  : "Ask a question or follow-up about your PDFs..."
              }
              className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!input.trim() || documentCount === 0 || isSending}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 transition-colors"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

