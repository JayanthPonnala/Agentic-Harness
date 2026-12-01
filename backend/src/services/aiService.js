import { config } from "../config.js";
import { AppError } from "../middleware/errorHandler.js";

async function parseErrorResponse(response) {
  let detail = `AI service request failed with status ${response.status}.`;
  try {
    const body = await response.json();
    if (body && typeof body.detail === "string") {
      detail = body.detail;
    } else if (body && typeof body.error === "string") {
      detail = body.error;
    }
  } catch {
    // Keep fallback error message if response body is not JSON.
  }
  return new AppError(detail, response.status >= 400 && response.status < 600 ? response.status : 502);
}

async function requestAiService(path, options) {
  let response;
  try {
    response = await fetch(`${config.aiServiceUrl}${path}`, options);
  } catch (err) {
    throw new AppError(
      `Unable to reach AI service at ${config.aiServiceUrl}. Ensure the Python FastAPI service is running.`,
      503
    );
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return response.json();
}

export async function checkAiHealth() {
  return requestAiService("/health", { method: "GET" });
}

export async function ingestPdf(fileBuffer, filename, mimetype) {
  const formData = new FormData();
  const blob = new Blob([fileBuffer], {
    type: mimetype || "application/pdf",
  });
  formData.append("file", blob, filename);

  return requestAiService("/ingest", {
    method: "POST",
    body: formData,
  });
}

export async function embedText(text) {
  const data = await requestAiService("/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return data.embedding;
}

export async function generateAnswer({ question, contexts, history }) {
  const data = await requestAiService("/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, contexts, history }),
  });
  return data.answer;
}

