import express from "express";
import multer from "multer";
import { config } from "../config.js";
import { pool, toVectorLiteral } from "../db.js";
import { AppError } from "../middleware/errorHandler.js";
import { ingestPdf } from "../services/aiService.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxFileSizeBytes,
    files: config.maxFilesPerUpload,
  },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      file.originalname.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      cb(new AppError(`"${file.originalname}" is not a PDF file.`, 400));
      return;
    }
    cb(null, true);
  },
});

router.get("/", async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, filename, file_size::bigint AS file_size, page_count, chunk_count, created_at
       FROM documents
       ORDER BY created_at DESC, id DESC`
    );

    const documents = result.rows.map((row) => ({
      id: row.id,
      filename: row.filename,
      fileSize: Number(row.file_size),
      pageCount: row.page_count,
      chunkCount: row.chunk_count,
      createdAt: row.created_at,
    }));

    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

router.post("/upload", upload.array("files", config.maxFilesPerUpload), async (req, res, next) => {
  try {
    const files = req.files;
    if (!files || files.length === 0) {
      throw new AppError("Please select at least one PDF file to upload.", 400);
    }

    const uploadedDocuments = [];
    const errors = [];

    for (const file of files) {
      try {
        const ingested = await ingestPdf(
          file.buffer,
          file.originalname,
          file.mimetype
        );

        const client = await pool.connect();
        try {
          await client.query("BEGIN");

          const docInsert = await client.query(
            `INSERT INTO documents (filename, file_size, page_count, chunk_count)
             VALUES ($1, $2, $3, $4)
             RETURNING id, filename, file_size::bigint AS file_size, page_count, chunk_count, created_at`,
            [
              file.originalname,
              file.size,
              ingested.page_count,
              ingested.chunks.length,
            ]
          );

          const doc = docInsert.rows[0];

          for (const chunk of ingested.chunks) {
            await client.query(
              `INSERT INTO document_chunks (document_id, page_number, chunk_index, content, embedding)
               VALUES ($1, $2, $3, $4, $5::vector)`,
              [
                doc.id,
                chunk.page_number,
                chunk.chunk_index,
                chunk.content,
                toVectorLiteral(chunk.embedding),
              ]
            );
          }

          await client.query("COMMIT");

          uploadedDocuments.push({
            id: doc.id,
            filename: doc.filename,
            fileSize: Number(doc.file_size),
            pageCount: doc.page_count,
            chunkCount: doc.chunk_count,
            createdAt: doc.created_at,
          });
        } catch (dbErr) {
          await client.query("ROLLBACK");
          throw dbErr;
        } finally {
          client.release();
        }
      } catch (fileErr) {
        errors.push({
          filename: file.originalname,
          error: fileErr.message || "Failed to process PDF.",
        });
      }
    }

    if (uploadedDocuments.length === 0 && errors.length > 0) {
      return res.status(400).json({
        error: errors.map((e) => `${e.filename}: ${e.error}`).join(" | "),
        documents: [],
        errors,
      });
    }

    const status = errors.length > 0 ? 207 : 201;
    return res.status(status).json({
      documents: uploadedDocuments,
      errors,
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid document ID.", 400);
    }

    const result = await pool.query(
      "DELETE FROM documents WHERE id = $1 RETURNING id, filename",
      [id]
    );

    if (result.rowCount === 0) {
      throw new AppError("Document not found.", 404);
    }

    res.json({ deleted: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;

