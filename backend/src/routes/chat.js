import express from "express";
import { config } from "../config.js";
import { pool, toVectorLiteral } from "../db.js";
import { AppError } from "../middleware/errorHandler.js";
import { embedText, generateAnswer } from "../services/aiService.js";

const router = express.Router();

function formatMessageRow(row) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    citations: Array.isArray(row.citations) ? row.citations : [],
    createdAt: row.created_at,
  };
}

router.get("/history", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, role, content, citations, created_at
       FROM chat_messages
       ORDER BY created_at ASC, id ASC`
    );

    res.json({ messages: result.rows.map(formatMessageRow) });
  } catch (err) {
    next(err);
  }
});

router.delete("/history", async (_req, res, next) => {
  try {
    await pool.query("DELETE FROM chat_messages");
    res.json({ cleared: true });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const rawQuestion = req.body?.question;
    const rawDocumentIds = req.body?.documentIds;

    if (typeof rawQuestion !== "string" || !rawQuestion.trim()) {
      throw new AppError("Please enter a non-empty question.", 400);
    }

    const question = rawQuestion.trim();
    if (question.length > 4000) {
      throw new AppError("Question must be 4000 characters or fewer.", 400);
    }

    let filterDocIds = null;
    if (rawDocumentIds !== undefined) {
      if (!Array.isArray(rawDocumentIds)) {
        throw new AppError("documentIds must be an array of document IDs.", 400);
      }
      if (rawDocumentIds.length > 0) {
        filterDocIds = rawDocumentIds.map((id) => Number(id));
        if (filterDocIds.some((id) => !Number.isInteger(id) || id <= 0)) {
          throw new AppError("documentIds must contain valid positive integers.", 400);
        }
      }
    }

    const countResult = filterDocIds
      ? await pool.query(
          "SELECT COUNT(*)::int AS count FROM document_chunks WHERE document_id = ANY($1::int[])",
          [filterDocIds]
        )
      : await pool.query("SELECT COUNT(*)::int AS count FROM document_chunks");

    if (countResult.rows[0].count === 0) {
      throw new AppError(
        filterDocIds
          ? "No indexed content found for the selected documents."
          : "Please upload at least one PDF document before asking questions.",
        400
      );
    }

    const queryEmbedding = await embedText(question);
    const vectorLiteral = toVectorLiteral(queryEmbedding);

    let chunkResult;
    try {
      chunkResult = filterDocIds
        ? await pool.query(
            `SELECT
               dc.id,
               dc.document_id,
               d.filename AS document_name,
               dc.page_number,
               dc.content,
               1 - (dc.embedding <=> $1::vector) AS similarity
             FROM document_chunks dc
             JOIN documents d ON d.id = dc.document_id
             WHERE dc.document_id = ANY($3::int[])
             ORDER BY dc.embedding <=> $1::vector ASC
             LIMIT $2`,
            [vectorLiteral, config.topKChunks, filterDocIds]
          )
        : await pool.query(
            `SELECT
               dc.id,
               dc.document_id,
               d.filename AS document_name,
               dc.page_number,
               dc.content,
               1 - (dc.embedding <=> $1::vector) AS similarity
             FROM document_chunks dc
             JOIN documents d ON d.id = dc.document_id
             ORDER BY dc.embedding <=> $1::vector ASC
             LIMIT $2`,
            [vectorLiteral, config.topKChunks]
          );
    } catch (dbErr) {
      if (
        typeof dbErr.message === "string" &&
        dbErr.message.includes("different vector dimensions")
      ) {
        throw new AppError(
          "Stored document embeddings use a different dimension than the current embedding model. Delete older documents and re-upload them.",
          409
        );
      }
      throw dbErr;
    }

    const retrievedRows = chunkResult.rows;
    if (retrievedRows.length === 0) {
      throw new AppError("No matching document chunks were retrieved.", 404);
    }

    const historyResult = await pool.query(
      `SELECT role, content
       FROM chat_messages
       ORDER BY created_at DESC, id DESC
       LIMIT 8`
    );
    const history = historyResult.rows.reverse();

    const contexts = retrievedRows.map((row) => ({
      document_name: row.document_name,
      page_number: row.page_number,
      content: row.content,
      similarity: Number(row.similarity),
    }));

    const answer = await generateAnswer({ question, contexts, history });

    // Deduplicate citations by document + page while preserving highest similarity order.
    const seenCitations = new Set();
    const citations = [];
    for (const row of retrievedRows) {
      const key = `${row.document_id}:${row.page_number}`;
      if (seenCitations.has(key)) {
        continue;
      }
      seenCitations.add(key);
      citations.push({
        documentId: row.document_id,
        documentName: row.document_name,
        pageNumber: row.page_number,
        snippet:
          row.content.length > 240
            ? `${row.content.slice(0, 240).trim()}...`
            : row.content,
        similarity: Number(Number(row.similarity).toFixed(3)),
      });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const userInsert = await client.query(
        `INSERT INTO chat_messages (role, content, citations)
         VALUES ('user', $1, '[]'::jsonb)
         RETURNING id, role, content, citations, created_at`,
        [question]
      );
      const assistantInsert = await client.query(
        `INSERT INTO chat_messages (role, content, citations)
         VALUES ('assistant', $1, $2::jsonb)
         RETURNING id, role, content, citations, created_at`,
        [answer, JSON.stringify(citations)]
      );
      await client.query("COMMIT");

      res.status(201).json({
        userMessage: formatMessageRow(userInsert.rows[0]),
        assistantMessage: formatMessageRow(assistantInsert.rows[0]),
      });
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
});

export default router;

