const NEXUS_API_CONFIG = {
  model: "gemini-2.5-flash-preview-09-2025",
  endpoint:
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent",
  maxRetries: 5
};

const state = {
  notification: "",
  apiStatus: { state: "online", message: "Pronto para Trabalho" },
  aiPrompt: "",
  isAiGenerating: false,
  projectName: "NEXUS_ALPHA_PRO",
  projectDocs: "Defina aqui os requisitos técnicos...",
  files: [
    {
      name: "README.md",
      content: "# Nexus Project Ready\nConfigure a documentação e execute o terminal.",
      language: "md"
    }
  ],
  activeFileIndex: 0
};

const els = {
  navbar: document.getElementById("navbar"),
  notification: document.getElementById("notification"),

  openModalBtn: document.getElementById("openModalBtn"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  modal: document.getElementById("modal"),
  scrollTopBtn: document.getElementById("scrollTopBtn"),

  apiDot: document.getElementById("apiDot"),
  apiMessage: document.getElementById("apiMessage"),
  apiMessageToolbar: document.getElementById("apiMessageToolbar"),

  projectNameInput: document.getElementById("projectNameInput"),
  projectDocsTextarea: document.getElementById("projectDocsTextarea"),
  docsCounter: document.getElementById("docsCounter"),

  fileList: document.getElementById("fileList"),
  activeFileName: document.getElementById("activeFileName"),
  editorTextarea: document.getElementById("editorTextarea"),
  copyFileBtn: document.getElementById("copyFileBtn"),

  aiForm: document.getElementById("aiForm"),
  aiPromptInput: document.getElementById("aiPromptInput"),
  executeBtn: document.getElementById("executeBtn"),

  loadingOverlay: document.getElementById("loadingOverlay"),
  loadingMessage: document.getElementById("loadingMessage")
};

function escapeHtml(str = "") {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getLanguageFromName(fileName = "") {
  const parts = fileName.split(".");
  return parts.length > 1 ? parts.pop().toLowerCase() : "txt";
}

function updateApiStatus(status) {
  state.apiStatus = status;

  els.apiMessage.textContent = status.message;
  els.apiMessageToolbar.textContent = `Status API: ${status.message}`;

  els.apiDot.classList.remove("online", "offline");
  els.apiDot.classList.add(status.state === "online" ? "online" : "offline");
}

function showNotification(message) {
  state.notification = message;
  els.notification.textContent = message;
  els.notification.classList.add("show");

  clearTimeout(showNotification._timer);
  showNotification._timer = setTimeout(() => {
    els.notification.classList.remove("show");
  }, 4000);
}

function setGenerating(isGenerating) {
  state.isAiGenerating = isGenerating;
  els.loadingOverlay.classList.toggle("hidden", !isGenerating);
  els.executeBtn.disabled = isGenerating;
  els.aiPromptInput.disabled = isGenerating;
}

function renderFileList() {
  els.fileList.innerHTML = state.files
    .map((file, index) => {
      const active = index === state.activeFileIndex ? "active" : "";
      return `
        <div class="file-item ${active}" data-index="${index}">
          <i data-lucide="file-code"></i>
          <span title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
        </div>
      `;
    })
    .join("");

  if (window.lucide) window.lucide.createIcons();
}

function renderEditor() {
  const activeFile = state.files[state.activeFileIndex];

  els.activeFileName.textContent = activeFile?.name || "Sem arquivo";
  els.editorTextarea.value = activeFile?.content || "";
}

function renderDocs() {
  els.projectDocsTextarea.value = state.projectDocs;
  els.docsCounter.textContent = `${state.projectDocs.length} / 5000`;
}

function renderProject() {
  els.projectNameInput.value = state.projectName;
  renderDocs();
  renderFileList();
  renderEditor();
}

function openModal() {
  els.modal.classList.remove("hidden");
}

function closeModal() {
  els.modal.classList.add("hidden");
}

function parseFiles(text) {
  const fileRegex = /FILE:\s*(.*?)\n([\s\S]*?)END_FILE/g;
  let match;
  const newFiles = [];

  while ((match = fileRegex.exec(text)) !== null) {
    newFiles.push({
      name: match[1].trim(),
      content: match[2].trim(),
      language: getLanguageFromName(match[1].trim())
    });
  }

  if (newFiles.length > 0) {
    state.files = newFiles;
    state.activeFileIndex = 0;
  } else {
    state.files = [
      {
        name: "nexus_log.txt",
        content: text,
        language: "txt"
      }
    ];
    state.activeFileIndex = 0;
  }

  renderProject();
}

async function generateAIResponse(prompt, projectContext = "", currentFiles = []) {
  const apiKey = ""; 
  // Coloque sua API key aqui se for usar direto no front:
  // const apiKey = "SUA_API_KEY";

  const systemInstruction = `
Você é o NEXUS SYNTHETIX ARCHITECT.
Contexto do Projeto: ${projectContext}
Ficheiros Atuais: ${JSON.stringify(currentFiles.map((f) => f.name))}

Sua saída deve seguir estritamente:
FILE: caminho/nome.ext
[CONTEÚDO]
END_FILE
  `.trim();

  if (!apiKey) {
    updateApiStatus({ state: "offline", message: "API key ausente" });

    return `FILE: nexus_log.txt
A interface foi convertida com sucesso para HTML/CSS/JS puro.

Para ativar a geração com IA em ambiente web comum:
1. Adicione sua API key no arquivo script.js
2. Ou use um backend/proxy para proteger sua chave
3. Depois envie novamente o prompt

Prompt recebido:
${prompt}
END_FILE`;
  }

  async function fetchWithRetry(retryCount = 0) {
    updateApiStatus({
      state: "loading",
      message: `Tentativa ${retryCount + 1}/${NEXUS_API_CONFIG.maxRetries}`
    });
    els.loadingMessage.textContent = `Tentativa ${retryCount + 1}/${NEXUS_API_CONFIG.maxRetries}`;

    try {
      const response = await fetch(`${NEXUS_API_CONFIG.endpoint}?key=${apiKey}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemInstruction }] }
        })
      });

      if (response.status === 429 && retryCount < NEXUS_API_CONFIG.maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
        return fetchWithRetry(retryCount + 1);
      }

      if (!response.ok) {
        throw new Error(`Status: ${response.status}`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error("Resposta vazia da API");
      }

      updateApiStatus({ state: "online", message: "Sincronizado" });
      return text;
    } catch (error) {
      if (retryCount < NEXUS_API_CONFIG.maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
        return fetchWithRetry(retryCount + 1);
      }

      updateApiStatus({ state: "offline", message: error.message });
      return `ERRO CRÍTICO NA API: ${error.message}`;
    }
  }

  return fetchWithRetry();
}

async function handleAISubmit(event) {
  event.preventDefault();

  const prompt = els.aiPromptInput.value.trim();
  if (!prompt) return;

  state.aiPrompt = prompt;
  setGenerating(true);

  try {
    const result = await generateAIResponse(prompt, state.projectDocs, state.files);
    parseFiles(result);
    showNotification("Dados Processados via Nexus Core.");
    state.aiPrompt = "";
    els.aiPromptInput.value = "";
  } finally {
    setGenerating(false);
  }
}

async function copyActiveFile() {
  const activeFile = state.files[state.activeFileIndex];
  if (!activeFile) return;

  try {
    await navigator.clipboard.writeText(activeFile.content);
    showNotification("Código na Área de Transferência.");
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = activeFile.content;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
    showNotification("Código na Área de Transferência.");
  }
}

function bindEvents() {
  window.addEventListener("scroll", () => {
    els.navbar.classList.toggle("scrolled", window.scrollY > 50);
  });

  els.scrollTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  els.openModalBtn.addEventListener("click", openModal);
  els.closeModalBtn.addEventListener("click", closeModal);

  els.modal.addEventListener("click", (event) => {
    if (event.target === els.modal) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.modal.classList.contains("hidden")) {
      closeModal();
    }
  });

  els.projectNameInput.addEventListener("input", (event) => {
    state.projectName = event.target.value;
  });

  els.projectDocsTextarea.addEventListener("input", (event) => {
    state.projectDocs = event.target.value;
    els.docsCounter.textContent = `${state.projectDocs.length} / 5000`;
  });

  els.fileList.addEventListener("click", (event) => {
    const item = event.target.closest(".file-item");
    if (!item) return;

    state.activeFileIndex = Number(item.dataset.index);
    renderFileList();
    renderEditor();
  });

  els.editorTextarea.addEventListener("input", (event) => {
    const activeFile = state.files[state.activeFileIndex];
    if (!activeFile) return;
    activeFile.content = event.target.value;
  });

  els.copyFileBtn.addEventListener("click", copyActiveFile);
  els.aiForm.addEventListener("submit", handleAISubmit);
}

function init() {
  renderProject();
  updateApiStatus(state.apiStatus);
  bindEvents();

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

init();
