"use client";

import { useRef, useState } from "react";
import {
  FileText,
  Loader2,
  Trash2,
  Upload,
  CheckSquare,
  Square,
  X,
} from "lucide-react";
import type { DocumentItem } from "@/lib/api";

interface DocumentSidebarProps {
  documents: DocumentItem[];
  selectedDocIds: number[];
  onToggleSelectDoc: (id: number) => void;
  onClearSelection: () => void;
  onUploadFiles: (files: File[]) => Promise<void>;
  onDeleteDocument: (id: number) => Promise<void>;
  isUploading: boolean;
  uploadError: string | null;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export function DocumentSidebar({
  documents,
  selectedDocIds,
  onToggleSelectDoc,
  onClearSelection,
  onUploadFiles,
  onDeleteDocument,
  isUploading,
  uploadError,
  isOpenMobile,
  onCloseMobile,
}: DocumentSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    await onUploadFiles(files);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await onDeleteDocument(id);
    } finally {
      setDeletingId(null);
    }
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Documents</h2>
          <p className="text-xs text-slate-500">
            {documents.length} PDF{documents.length === 1 ? "" : "s"} indexed
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
          aria-label="Close documents panel"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Upload Dropzone */}
      <div className="p-4 border-b border-slate-200">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isUploading) {
              fileInputRef.current?.click();
            }
          }}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
            isDragging
              ? "border-indigo-500 bg-indigo-50"
              : "border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-slate-100"
          } ${isUploading ? "pointer-events-none opacity-60" : ""}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          {isUploading ? (
            <div className="flex flex-col items-center gap-2 py-1">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              <span className="text-xs font-medium text-slate-700">
                Extracting & indexing PDFs...
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <Upload className="h-6 w-6 text-indigo-600" />
              <span className="text-xs font-semibold text-slate-800">
                Upload PDF documents
              </span>
              <span className="text-[11px] text-slate-500">
                Drop multiple PDFs here or click to browse
              </span>
            </div>
          )}
        </div>

        {uploadError && (
          <div className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {uploadError}
          </div>
        )}
      </div>

      {/* Filter Indicator */}
      {documents.length > 0 && (
        <div className="flex items-center justify-between bg-slate-50 px-4 py-2 border-b border-slate-200 text-xs">
          <span className="text-slate-600">
            {selectedDocIds.length === 0
              ? "Searching all documents"
              : `Scoped to ${selectedDocIds.length} selected`}
          </span>
          {selectedDocIds.length > 0 && (
            <button
              type="button"
              onClick={onClearSelection}
              className="font-medium text-indigo-600 hover:text-indigo-800"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Document List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {documents.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            No PDFs uploaded yet. Upload one or more documents above to start
            asking questions.
          </div>
        ) : (
          documents.map((doc) => {
            const isSelected = selectedDocIds.includes(doc.id);
            const isDeleting = deletingId === doc.id;

            return (
              <div
                key={doc.id}
                className={`group rounded-xl border p-3 transition-colors ${
                  isSelected
                    ? "border-indigo-300 bg-indigo-50/50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleSelectDoc(doc.id)}
                    className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600"
                    title={
                      isSelected
                        ? "Remove from search scope"
                        : "Scope questions to this document"
                    }
                    aria-label={`Select ${doc.filename}`}
                  >
                    {isSelected ? (
                      <CheckSquare className="h-4 w-4 text-indigo-600" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <FileText className="h-4 w-4 shrink-0 text-rose-500" />
                      <p
                        className="truncate text-xs font-semibold text-slate-900"
                        title={doc.filename}
                      >
                        {doc.filename}
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      <span>{doc.pageCount} pg</span>
                      <span>•</span>
                      <span>{doc.chunkCount} chunks</span>
                      <span>•</span>
                      <span>{formatBytes(doc.fileSize)}</span>
                      {doc.createdAt && (
                        <>
                          <span>•</span>
                          <span>{formatDate(doc.createdAt)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => handleDelete(doc.id)}
                    className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    title="Delete document"
                    aria-label={`Delete ${doc.filename}`}
                  >
                    {isDeleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-80 lg:shrink-0 h-full">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-80 max-w-[85vw] h-full shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}

