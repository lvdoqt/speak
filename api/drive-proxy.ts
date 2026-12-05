import { fetchGoogleDriveFile } from '../server/geminiService.ts';

interface VercelReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: any) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const rawId = req.query?.fileId;
    const fileId = Array.isArray(rawId) ? rawId[0] || '' : rawId || '';
    const fileData = await fetchGoogleDriveFile(fileId);
    return res.status(200).json(fileData);
  } catch (error: any) {
    console.error('[Vercel /api/drive-proxy] error:', error?.message || error);
    const statusCode = Number(error?.httpStatus) || 500;
    return res.status(statusCode).json({
      error: error?.message || 'Failed to download Google Drive media',
    });
  }
}
