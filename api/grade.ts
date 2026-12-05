import {
  evaluateSpeakingSubmission,
  formatGeminiError,
  isTransientError,
} from '../server/geminiService.ts';

interface VercelReq {
  method?: string;
  body?: any;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: any) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const parsedBody =
      typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const evaluationResult = await evaluateSpeakingSubmission(parsedBody);
    return res.status(200).json(evaluationResult);
  } catch (error: any) {
    console.error('[Vercel /api/grade] error:', error?.message || error);
    const statusCode = Number(error?.httpStatus) || 500;
    return res.status(statusCode).json({
      error: formatGeminiError(error),
      retryable: isTransientError(error),
    });
  }
}
