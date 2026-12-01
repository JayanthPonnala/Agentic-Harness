(() => {
  // Realistic initial sample documents
  const state = {
    documents: [
      {
        id: "doc-1",
        name: "Q3_Earnings_Report.pdf",
        pages: 18,
        size: "2.4 MB",
        selected: true,
      },
      {
        id: "doc-2",
        name: "Security_Architecture_v2.pdf",
        pages: 24,
        size: "1.8 MB",
        selected: true,
      },
      {
        id: "doc-3",
        name: "Product_Roadmap_2027.pdf",
        pages: 12,
        size: "980 KB",
        selected: false,
      },
    ],
    threads: [
      {
        id: "thread-1",
        title: "Q3 Financial & Security Overview",
        time: "Today",
        messages: [
          {
            role: "user",
            paragraphs: [
              "Can you summarize the main Q3 revenue highlights and call out any related security compliance milestones?"
            ],
            citations: [],
          },
          {
            role: "assistant",
            paragraphs: [
              "Here is a concise summary based on your uploaded Q3 report and security architecture documentation:",
            ],
            bullets: [
              "Recurring revenue grew 24% year-over-year, driven primarily by enterprise multi-seat expansions.",
              "Gross margin improved by 2.1 percentage points due to lower inference and storage overhead.",
              "Zero-trust service authentication and automated key rotation were completed ahead of the Q4 SOC 2 audit window.",
            ],
            citations: [
              "Q3_Earnings_Report.pdf · p. 4",
              "Q3_Earnings_Report.pdf · p. 9",
              "Security_Architecture_v2.pdf · p. 11",
            ],
          },
        ],
      },
      {
        id: "thread-2",
        title: "API Rate Limiting Policy",
        time: "Yesterday",
        messages: [
          {
            role: "user",
            paragraphs: [
              "What rate limits are specified for external workspace API tokens?"
            ],
            citations: [],
          },
          {
            role: "assistant",
            paragraphs: [
              "Standard workspace tokens allow up to 120 requests per minute with burst protection, while enterprise tiers scale to 1,000 requests per minute per tenant.",
            ],
            citations: ["Security_Architecture_v2.pdf · p. 16"],
          },
        ],
      },
      {
        id: "thread-3",
        title: "2027 Release Milestones",
        time: "Nov 28",
        messages: [
          {
            role: "user",
            paragraphs: [
              "Which customer-facing features are prioritized for H1 in the roadmap?"
            ],
            citations: [],
          },
          {
            role: "assistant",
            paragraphs: [
              "H1 focuses on multi-document comparison views, shared team collections, and faster citation previews inside the main workspace.",
            ],
            citations: ["Product_Roadmap_2027.pdf · p. 3"],
          },
        ],
      },
    ],
    activeThreadId: "thread-1",
    isDocsPanelOpen: true,
  };

  // DOM References
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("backdrop");
  const openSidebarBtn = document.getElementById("openSidebarBtn");
  const closeSidebarBtn = document.getElementById("closeSidebarBtn");
  const newChatBtn = document.getElementById("newChatBtn");

  const chatHistoryList = document.getElementById("chatHistoryList");
  const sidebarDocList = document.getElementById("sidebarDocList");
  const sidebarDocCount = document.getElementById("sidebarDocCount");

  const activeChatTitle = document.getElementById("activeChatTitle");
  const topbarContextMeta = document.getElementById("topbarContextMeta");
  const topbarDocBadge = document.getElementById("topbarDocBadge");
  const toggleDocsPanelBtn = document.getElementById("toggleDocsPanelBtn");

  const documentPanel = document.getElementById("documentPanel");
  const closeDocsPanelBtn = document.getElementById("closeDocsPanelBtn");
  const panelAddPdfBtn = document.getElementById("panelAddPdfBtn");
  const panelSubtitle = document.getElementById("panelSubtitle");
  const documentList = document.getElementById("documentList");

  const uploadDropzone = document.getElementById("uploadDropzone");
  const pdfFileInput = document.getElementById("pdfFileInput");
  const uploadNotice = document.getElementById("uploadNotice");
  const composerAttachBtn = document.getElementById("composerAttachBtn");

  const chatScrollArea = document.getElementById("chatScrollArea");
  const chatMessages = document.getElementById("chatMessages");
  const chatForm = document.getElementById("chatForm");
  const messageInput = document.getElementById("messageInput");
  const sendBtn = document.getElementById("sendBtn");

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function isMobileViewport() {
    return window.innerWidth <= 1080;
  }

  function closeDrawers() {
    sidebar.classList.remove("open-drawer");
    documentPanel.classList.remove("open-drawer");
    backdrop.classList.remove("visible");
  }

  function openSidebar() {
    closeDrawers();
    sidebar.classList.add("open-drawer");
    backdrop.classList.add("visible");
  }

  function openDocsDrawer() {
    closeDrawers();
    documentPanel.classList.add("open-drawer");
    backdrop.classList.add("visible");
  }

  function getActiveThread() {
    return state.threads.find((t) => t.id === state.activeThreadId) || state.threads[0];
  }

  function showNotice(text, isError = false) {
    uploadNotice.textContent = text;
    uploadNotice.classList.toggle("error", isError);
    uploadNotice.hidden = false;
    window.clearTimeout(showNotice._timer);
    showNotice._timer = window.setTimeout(() => {
      uploadNotice.hidden = true;
    }, 4500);
  }

  function renderSidebar() {
    chatHistoryList.innerHTML = "";
    state.threads.forEach((thread) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nav-item-btn${thread.id === state.activeThreadId ? " active" : ""}`;
      btn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span class="nav-item-label"></span>
        <span class="nav-item-time"></span>
      `;
      btn.querySelector(".nav-item-label").textContent = thread.title;
      btn.querySelector(".nav-item-time").textContent = thread.time;
      btn.addEventListener("click", () => {
        state.activeThreadId = thread.id;
        renderAll();
        if (window.innerWidth <= 820) {
          closeDrawers();
        }
      });
      li.appendChild(btn);
      chatHistoryList.appendChild(li);
    });

    sidebarDocCount.textContent = String(state.documents.length);
    sidebarDocList.innerHTML = "";
    state.documents.forEach((doc) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `nav-item-btn${doc.selected ? " active" : ""}`;
      btn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        <span class="nav-item-label"></span>
      `;
      btn.querySelector(".nav-item-label").textContent = doc.name;
      btn.addEventListener("click", () => {
        doc.selected = !doc.selected;
        renderDocuments();
        renderSidebar();
        renderTopbar();
        if (isMobileViewport()) {
          openDocsDrawer();
        }
      });
      li.appendChild(btn);
      sidebarDocList.appendChild(li);
    });
  }

  function renderTopbar() {
    const activeThread = getActiveThread();
    activeChatTitle.textContent = activeThread ? activeThread.title : "New Chat";

    const total = state.documents.length;
    const activeCount = state.documents.filter((d) => d.selected).length;
    topbarDocBadge.textContent = String(total);
    topbarContextMeta.textContent =
      total === 0
        ? "No PDFs uploaded"
        : activeCount > 0
          ? `${activeCount} of ${total} PDFs focused`
          : `${total} PDF${total === 1 ? "" : "s"} available`;
  }

  function renderDocuments() {
    const count = state.documents.length;
    panelSubtitle.textContent = `${count} document${count === 1 ? "" : "s"} loaded`;
    documentList.innerHTML = "";

    if (count === 0) {
      const empty = document.createElement("div");
      empty.className = "doc-empty";
      empty.textContent =
        "No PDFs uploaded yet. Drag and drop files into the upload area or click + Add PDF.";
      documentList.appendChild(empty);
      return;
    }

    state.documents.forEach((doc) => {
      const card = document.createElement("div");
      card.className = `doc-card${doc.selected ? " selected" : ""}`;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.innerHTML = `
        <div class="doc-file-icon" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
        </div>
        <div class="doc-info">
          <p class="doc-name"></p>
          <p class="doc-meta"></p>
        </div>
        <button class="doc-remove-btn" type="button" aria-label="Remove document">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      `;

      const nameEl = card.querySelector(".doc-name");
      const metaEl = card.querySelector(".doc-meta");
      const removeBtn = card.querySelector(".doc-remove-btn");

      nameEl.textContent = doc.name;
      nameEl.title = doc.name;
      metaEl.textContent = `${doc.pages ? `${doc.pages} pages · ` : ""}${doc.size}`;

      card.addEventListener("click", (e) => {
        if (e.target.closest(".doc-remove-btn")) return;
        doc.selected = !doc.selected;
        renderDocuments();
        renderSidebar();
        renderTopbar();
      });

      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          doc.selected = !doc.selected;
          renderDocuments();
          renderSidebar();
          renderTopbar();
        }
      });

      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.documents = state.documents.filter((d) => d.id !== doc.id);
        renderDocuments();
        renderSidebar();
        renderTopbar();
      });

      documentList.appendChild(card);
    });
  }

  function renderMessages() {
    const activeThread = getActiveThread();
    chatMessages.innerHTML = "";

    if (!activeThread || activeThread.messages.length === 0) {
      return;
    }

    activeThread.messages.forEach((msg) => {
      const row = document.createElement("div");
      row.className = `message-row ${msg.role}`;

      const avatar = document.createElement("div");
      avatar.className = `avatar ${msg.role === "user" ? "user" : "ai"}`;
      avatar.textContent = msg.role === "user" ? "You" : "AH";

      const card = document.createElement("div");
      card.className = "message-card";

      (msg.paragraphs || []).forEach((text) => {
        const p = document.createElement("p");
        p.textContent = text;
        card.appendChild(p);
      });

      if (msg.bullets && msg.bullets.length > 0) {
        const ul = document.createElement("ul");
        msg.bullets.forEach((item) => {
          const li = document.createElement("li");
          li.textContent = item;
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }

      if (msg.citations && msg.citations.length > 0) {
        const citationRow = document.createElement("div");
        citationRow.className = "citation-row";
        msg.citations.forEach((cite) => {
          const chip = document.createElement("span");
          chip.className = "citation-chip";
          chip.textContent = cite;
          citationRow.appendChild(chip);
        });
        card.appendChild(citationRow);
      }

      if (msg.role === "user") {
        row.appendChild(card);
        row.appendChild(avatar);
      } else {
        row.appendChild(avatar);
        row.appendChild(card);
      }

      chatMessages.appendChild(row);
    });
  }

  function renderAll() {
    renderSidebar();
    renderTopbar();
    renderDocuments();
    renderMessages();
  }

  function handlePdfFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const validPdfs = files.filter(
      (file) =>
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf")
    );
    const rejected = files.length - validPdfs.length;

    if (validPdfs.length === 0) {
      showNotice("Please select valid PDF (.pdf) files.", true);
      return;
    }

    validPdfs.forEach((file) => {
      state.documents.unshift({
        id: `doc-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        name: file.name,
        pages: null,
        size: formatBytes(file.size),
        selected: true,
      });
    });

    renderDocuments();
    renderSidebar();
    renderTopbar();

    const addedLabel =
      validPdfs.length === 1
        ? `Added "${validPdfs[0].name}" to the document panel.`
        : `Added ${validPdfs.length} PDF files to the document panel.`;

    showNotice(
      rejected > 0
        ? `${addedLabel} (${rejected} non-PDF file skipped.)`
        : addedLabel,
      false
    );
  }

  function buildSampleReply(question) {
    const focusedDocs = state.documents.filter((d) => d.selected);
    const sourceDocs = focusedDocs.length > 0 ? focusedDocs : state.documents;

    if (sourceDocs.length === 0) {
      return {
        role: "assistant",
        paragraphs: [
          "No PDF documents are currently loaded. Drop one or more PDFs into the upload area above, then ask your question again.",
        ],
        citations: [],
      };
    }

    const docNames = sourceDocs.slice(0, 2).map((d) => d.name);
    return {
      role: "assistant",
      paragraphs: [
        `UI Preview — Ready to analyze "${question}" across ${sourceDocs.length} loaded PDF${sourceDocs.length === 1 ? "" : "s"} (${docNames.join(", ")}${sourceDocs.length > 2 ? ", ..." : ""}).`,
        "Connect a backend service in a future step to extract text chunks and generate live grounded answers.",
      ],
      citations: docNames.map((name, idx) => `${name} · p. ${idx + 2}`),
    };
  }

  function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text) return;

    let activeThread = getActiveThread();
    if (!activeThread) {
      activeThread = {
        id: `thread-${Date.now()}`,
        title: text.slice(0, 38),
        time: "Just now",
        messages: [],
      };
      state.threads.unshift(activeThread);
      state.activeThreadId = activeThread.id;
    } else if (activeThread.messages.length === 0) {
      activeThread.title = text.length > 38 ? `${text.slice(0, 38)}...` : text;
      activeThread.time = "Just now";
    }

    activeThread.messages.push({
      role: "user",
      paragraphs: [text],
      citations: [],
    });

    activeThread.messages.push(buildSampleReply(text));

    messageInput.value = "";
    messageInput.style.height = "auto";
    sendBtn.disabled = true;

    renderAll();
    chatScrollArea.scrollTo({
      top: chatScrollArea.scrollHeight,
      behavior: "smooth",
    });
  }

  // Event Listeners
  openSidebarBtn.addEventListener("click", openSidebar);
  closeSidebarBtn.addEventListener("click", closeDrawers);
  backdrop.addEventListener("click", closeDrawers);

  toggleDocsPanelBtn.addEventListener("click", () => {
    if (isMobileViewport()) {
      if (documentPanel.classList.contains("open-drawer")) {
        closeDrawers();
      } else {
        openDocsDrawer();
      }
      return;
    }

    state.isDocsPanelOpen = !state.isDocsPanelOpen;
    documentPanel.classList.toggle("collapsed", !state.isDocsPanelOpen);
    toggleDocsPanelBtn.setAttribute("aria-expanded", String(state.isDocsPanelOpen));
  });

  closeDocsPanelBtn.addEventListener("click", closeDrawers);

  newChatBtn.addEventListener("click", () => {
    const newThread = {
      id: `thread-${Date.now()}`,
      title: "New Chat",
      time: "Now",
      messages: [],
    };
    state.threads.unshift(newThread);
    state.activeThreadId = newThread.id;
    renderAll();
    chatScrollArea.scrollTo({ top: 0, behavior: "smooth" });
    messageInput.focus();
    if (window.innerWidth <= 820) {
      closeDrawers();
    }
  });

  // PDF Drag & Drop + File Picker
  uploadDropzone.addEventListener("click", () => pdfFileInput.click());
  panelAddPdfBtn.addEventListener("click", () => pdfFileInput.click());
  composerAttachBtn.addEventListener("click", () => pdfFileInput.click());

  uploadDropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pdfFileInput.click();
    }
  });

  ["dragenter", "dragover"].forEach((evt) => {
    uploadDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      uploadDropzone.classList.add("drag-active");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    uploadDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      uploadDropzone.classList.remove("drag-active");
    });
  });

  uploadDropzone.addEventListener("drop", (e) => {
    handlePdfFiles(e.dataTransfer?.files);
  });

  pdfFileInput.addEventListener("change", (e) => {
    handlePdfFiles(e.target.files);
    pdfFileInput.value = "";
  });

  // Starter Prompt Chips
  document.querySelectorAll(".prompt-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const prompt = chip.getAttribute("data-prompt");
      if (prompt) {
        sendMessage(prompt);
      }
    });
  });

  // Composer Auto-resize & Submit
  messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";
    messageInput.style.height = `${Math.min(messageInput.scrollHeight, 140)}px`;
    sendBtn.disabled = messageInput.value.trim().length === 0;
  });

  messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) {
        sendMessage(messageInput.value);
      }
    }
  });

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(messageInput.value);
  });

  renderAll();
})();
