"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, FileStack, Menu } from "lucide-react";
import {
  askQuestion,
  clearChatHistory,
  deleteDocument,
  fetchChatHistory,
  fetchDocuments,
  fetchHealth,
  uploadDocuments,
  type ChatMessage,
  type DocumentItem,
  type HealthResponse,
} from "@/lib/api";
import { ChatInterface } from "@/components/ChatInterface";
import { DocumentSidebar } from "@/components/DocumentSidebar";

export default function HomePage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const loadInitialData = useCallback(async () => {
    try {
      const [docs, history, status] = await Promise.all([
        fetchDocuments(),
        fetchChatHistory(),
        fetchHealth().catch(() => null),
      ]);
      setDocuments(docs);
      setMessages(history);
      setHealth(status);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the Agentic Harness backend."
      );
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleUploadFiles = async (files: File[]) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const result = await uploadDocuments(files);
      if (result.documents.length > 0) {
        setDocuments((prev) => [...result.documents, ...prev]);
      }
      if (result.errors && result.errors.length > 0) {
        setUploadError(
          result.errors.map((e) => `${e.filename}: ${e.error}`).join(" | ")
        );
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload PDF files."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (id: number) => {
    setUploadError(null);
    try {
      await deleteDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      setSelectedDocIds((prev) => prev.filter((docId) => docId !== id));
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to delete document."
      );
    }
  };

  const handleToggleSelectDoc = (id: number) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSendMessage = async (question: string) => {
    setIsSending(true);
    setChatError(null);
    try {
      const { userMessage, assistantMessage } = await askQuestion(
        question,
        selectedDocIds.length > 0 ? selectedDocIds : undefined
      );
      setMessages((prev) => [...prev, userMessage, assistantMessage]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Failed to generate answer."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleClearHistory = async () => {
    setChatError(null);
    try {
      await clearChatHistory();
      setMessages([]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Failed to clear chat history."
      );
    }
  };

  const isHealthy =
    health?.status === "ok" && health.aiService?.ai_configured === true;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      {/* Top Navbar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open documents sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileStack className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 leading-tight">
                Agentic Harness
              </h1>
              <p className="text-[11px] text-slate-500 leading-tight">
                Multi-Document AI Assistant
              </p>
            </div>
          </div>
        </div>

        {/* Service Status Badge */}
        {health && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              isHealthy
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
            title={
              !health.database
                ? health.databaseError || "Database unavailable"
                : !health.aiService
                  ? health.aiServiceError || "AI service unavailable"
                  : !health.aiService.ai_configured
                    ? "AI_API_KEY is not configured in ai-service"
                    : `Connected (${health.aiService.llm_model})`
            }
          >
            {isHealthy ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  Ready ({health.aiService?.llm_model})
                </span>
                <span className="sm:hidden">Ready</span>
              </>
            ) : (
              <>
                <AlertCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {!health.database
                    ? "DB disconnected"
                    : !health.aiService
                      ? "AI service offline"
                      : "Set AI_API_KEY"}
                </span>
                <span className="sm:hidden">Setup needed</span>
              </>
            )}
          </div>
        )}
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0">
        <DocumentSidebar
          documents={documents}
          selectedDocIds={selectedDocIds}
          onToggleSelectDoc={handleToggleSelectDoc}
          onClearSelection={() => setSelectedDocIds([])}
          onUploadFiles={handleUploadFiles}
          onDeleteDocument={handleDeleteDocument}
          isUploading={isUploading}
          uploadError={uploadError}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <ChatInterface
          messages={messages}
          documentCount={documents.length}
          selectedDocCount={selectedDocIds.length}
          isSending={isSending}
          chatError={chatError}
          onSendMessage={handleSendMessage}
          onClearHistory={handleClearHistory}
        />
      </div>
    </div>
  );
}

