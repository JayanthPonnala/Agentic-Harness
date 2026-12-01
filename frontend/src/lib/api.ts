export interface DocumentItem {
  id: number;
  filename: string;
  fileSize: number;
  pageCount: number;
  chunkCount: number;
  createdAt: string;
}

export interface Citation {
  documentId: number;
  documentName: string;
  pageNumber: number;
  snippet: string;
  similarity?: number;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  citations: Citation[];
  createdAt: string;
}

export interface UploadResponse {
  documents: DocumentItem[];
  errors: Array<{ filename: string; error: string }>;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  database: boolean;
  aiService: {
    status: string;
    ai_configured: boolean;
    llm_model: string;
    embedding_model: string;
  } | null;
  databaseError?: string;
  aiServiceError?: string;
}

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

async function handleJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data.error === "string"
        ? data.error
        : `Request failed with status ${res.status}.`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`, { cache: "no-store" });
  return res.json();
}

export async function fetchDocuments(): Promise<DocumentItem[]> {
  const res = await fetch(`${API_BASE}/api/documents`, { cache: "no-store" });
  const data = await handleJsonResponse<{ documents: DocumentItem[] }>(res);
  return data.documents;
}

export async function uploadDocuments(files: File[]): Promise<UploadResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const res = await fetch(`${API_BASE}/api/documents/upload`, {
    method: "POST",
    body: formData,
  });
  return handleJsonResponse<UploadResponse>(res);
}

export async function deleteDocument(id: number): Promise<void> {
  const res = await fetch(`${API_BASE}/api/documents/${id}`, {
    method: "DELETE",
  });
  await handleJsonResponse<{ deleted: { id: number; filename: string } }>(res);
}

export async function fetchChatHistory(): Promise<ChatMessage[]> {
  const res = await fetch(`${API_BASE}/api/chat/history`, {
    cache: "no-store",
  });
  const data = await handleJsonResponse<{ messages: ChatMessage[] }>(res);
  return data.messages;
}

export async function clearChatHistory(): Promise<void> {
  const res = await fetch(`${API_BASE}/api/chat/history`, {
    method: "DELETE",
  });
  await handleJsonResponse<{ cleared: boolean }>(res);
}

export async function askQuestion(
  question: string,
  documentIds?: number[]
): Promise<{ userMessage: ChatMessage; assistantMessage: ChatMessage }> {
  const payload: { question: string; documentIds?: number[] } = { question };
  if (documentIds && documentIds.length > 0) {
    payload.documentIds = documentIds;
  }

  const res = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJsonResponse<{
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
  }>(res);
}

