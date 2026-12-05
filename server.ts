import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import {
  evaluateSpeakingSubmission,
  fetchGoogleDriveFile,
  formatGeminiError,
  getPoolStatus,
  isTransientError,
} from './server/geminiService.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Support large payloads for inline audio/video base64 data
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Health check endpoint (returns key pool count only — never key values)
app.get('/api/health', (_req, res) => {
  res.status(200).json(getPoolStatus());
});

// Drive proxy to fetch public files for evaluation if needed
app.get('/api/drive-proxy', async (req, res) => {
  try {
    const fileId = typeof req.query.fileId === 'string' ? req.query.fileId : '';
    const fileData = await fetchGoogleDriveFile(fileId);
    return res.json(fileData);
  } catch (error: any) {
    console.error('Drive proxy error:', error?.message || error);
    const statusCode = Number(error?.httpStatus) || 500;
    return res.status(statusCode).json({
      error: error?.message || 'Failed to download Google Drive media',
    });
  }
});

// Grade speaking submission using Gemini with automatic 3-key rotation & failover
app.post('/api/grade', async (req, res) => {
  try {
    const evaluationResult = await evaluateSpeakingSubmission(req.body);
    return res.json(evaluationResult);
  } catch (error: any) {
    console.error('Grading error caught:', error?.message || error);
    const statusCode = Number(error?.httpStatus) || 500;
    const friendlyMessage = formatGeminiError(error);
    const retryable = isTransientError(error);

    return res.status(statusCode).json({
      error: friendlyMessage,
      retryable,
    });
  }
});

// Configure Vite middleware in dev or static files in production
async function startServer() {
  const distDir = path.resolve('dist');
  const distIndex = path.join(distDir, 'index.html');
  const isDev =
    process.env.NODE_ENV === 'development' ||
    process.env.npm_lifecycle_event === 'dev';

  if (isDev && process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndex);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    const pool = getPoolStatus();
    console.log(
      `Server listening on http://0.0.0.0:${PORT} (Gemini keys configured: ${pool.configuredKeyCount})`
    );
  });
}

startServer();
