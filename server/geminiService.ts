import { GoogleGenAI, Type } from '@google/genai';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const DRIVE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;
const MAX_DRIVE_BYTES = 35 * 1024 * 1024; // 35 MB cap
const MAX_INLINE_MEDIA_BASE64_CHARS = 48 * 1024 * 1024; // ~36 MB raw media

// In-memory round-robin state and per-slot cooldowns (for warm server / serverless instances)
let roundRobinCursor = 0;
const slotCooldownUntil = new Map<number, number>();

function isPlaceholderKey(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  const upper = trimmed.toUpperCase();
  return (
    upper.startsWith('MY_GEMINI_API_KEY') ||
    upper.startsWith('YOUR_GEMINI_API_KEY') ||
    upper === 'REPLACE_ME'
  );
}

/**
 * Reads up to 3 (or more) server-side Gemini API keys from environment variables.
 * Supports:
 * - GEMINI_API_KEY_1, GEMINI_API_KEY_2, GEMINI_API_KEY_3
 * - GEMINI_API_KEY (default / AI Studio injected secret)
 * - GEMINI_API_KEYS (optional comma-separated list)
 */
export function getGeminiKeyPool(): string[] {
  const rawCandidates: string[] = [];

  const numberedKeys = [
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY,
  ];

  for (const key of numberedKeys) {
    if (typeof key === 'string' && !isPlaceholderKey(key)) {
      rawCandidates.push(key.trim());
    }
  }

  if (typeof process.env.GEMINI_API_KEYS === 'string' && process.env.GEMINI_API_KEYS.trim()) {
    const parts = process.env.GEMINI_API_KEYS.split(/[\n,;]+/);
    for (const part of parts) {
      if (!isPlaceholderKey(part)) {
        rawCandidates.push(part.trim());
      }
    }
  }

  // Deduplicate while preserving order
  return Array.from(new Set(rawCandidates));
}

export function getPoolStatus() {
  const keys = getGeminiKeyPool();
  return {
    status: 'ok',
    configuredKeyCount: keys.length,
    rotationEnabled: keys.length > 1,
  };
}

export function isRateLimitError(error: any): boolean {
  if (!error) return false;
  const status = error.status || error.code || error.statusCode;
  if (status === 429 || status === 'RESOURCE_EXHAUSTED') return true;
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  );
}

export function isInvalidKeyError(error: any): boolean {
  if (!error) return false;
  const status = error.status || error.code || error.statusCode;
  if (status === 401 || status === 403 || status === 'PERMISSION_DENIED') return true;
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    msg.includes('api_key_invalid') ||
    msg.includes('api key not valid') ||
    msg.includes('permission_denied') ||
    msg.includes('invalid api key')
  );
}

export function isTransientError(error: any): boolean {
  if (!error) return false;
  if (isRateLimitError(error)) return true;
  const status = error.status || error.code || error.statusCode;
  if (status === 503 || status === 500 || status === 'UNAVAILABLE') {
    return true;
  }
  const errorMsg = String(error?.message || error || '').toLowerCase();
  return (
    errorMsg.includes('503') ||
    errorMsg.includes('high demand') ||
    errorMsg.includes('spikes in demand') ||
    errorMsg.includes('unavailable') ||
    errorMsg.includes('overloaded') ||
    errorMsg.includes('econnreset') ||
    errorMsg.includes('etimedout') ||
    errorMsg.includes('timeout')
  );
}

export function formatGeminiError(error: any): string {
  const rawMsg = typeof error?.message === 'string' ? error.message : JSON.stringify(error);

  if (rawMsg.includes('NO_GEMINI_API_KEY')) {
    return 'Chưa cấu hình GEMINI_API_KEY (hoặc GEMINI_API_KEY_1/2/3) trong biến môi trường máy chủ.';
  }

  try {
    const jsonMatch = rawMsg.match(/\{[\s\S]*"error"[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.error) {
        const errObj = parsed.error;
        if (
          errObj.code === 503 ||
          errObj.status === 'UNAVAILABLE' ||
          (errObj.message &&
            (errObj.message.includes('high demand') || errObj.message.includes('demand')))
        ) {
          return 'Máy chủ AI của Google đang có lượng truy cập cao đột biến (Mã 503). Hệ thống đã tự động xoay vòng key và thử lại nhưng chưa kịp phản hồi. Vui lòng bấm "Thử lại ngay" sau vài giây.';
        }
        if (errObj.code === 429 || errObj.status === 'RESOURCE_EXHAUSTED') {
          return 'Tất cả các API key trong vòng xoay đều tạm chạm giới hạn lượt chấm/phút (Mã 429). Vui lòng đợi khoảng 10-15 giây rồi bấm "Thử lại ngay".';
        }
        if (errObj.message) {
          return errObj.message;
        }
      }
    }
  } catch {
    // Ignore JSON parse failure
  }

  if (isRateLimitError(error)) {
    return 'Các API key đang tạm chạm giới hạn tần suất (Mã 429). Vui lòng đợi khoảng 10 giây rồi bấm "Thử lại ngay".';
  }

  if (isTransientError(error)) {
    return 'Máy chủ AI của Google đang quá tải tạm thời (Mã 503). Vui lòng bấm "Thử lại ngay" sau vài giây.';
  }

  return rawMsg || 'Không thể kết nối đến dịch vụ AI để chấm bài. Vui lòng thử lại.';
}

/**
 * Selects ordered slot indices for round-robin load spreading:
 * 1) Non-cooled-down slots starting at the round-robin cursor
 * 2) Cooled-down slots sorted by earliest expiry (fallback if all slots are hot)
 */
function buildOrderedKeySlots(poolSize: number): number[] {
  const now = Date.now();
  const start = roundRobinCursor % poolSize;
  roundRobinCursor = (roundRobinCursor + 1) % poolSize;

  const ready: number[] = [];
  const cooling: Array<{ slot: number; until: number }> = [];

  for (let offset = 0; offset < poolSize; offset++) {
    const slot = (start + offset) % poolSize;
    const until = slotCooldownUntil.get(slot) || 0;
    if (until <= now) {
      ready.push(slot);
    } else {
      cooling.push({ slot, until });
    }
  }

  cooling.sort((a, b) => a.until - b.until);
  return [...ready, ...cooling.map((item) => item.slot)];
}

async function generateContentWithKeyRotation(params: {
  contents: any;
  config: any;
}) {
  const keyPool = getGeminiKeyPool();
  if (keyPool.length === 0) {
    throw new Error('NO_GEMINI_API_KEY');
  }

  const candidateModels = ['gemini-3.8-flash', 'gemini-flash-latest'];
  const orderedSlots = buildOrderedKeySlots(keyPool.length);
  let lastError: any = null;

  for (const model of candidateModels) {
    for (const slot of orderedSlots) {
      const apiKey = keyPool[slot];
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const maxAttemptsForSlot = keyPool.length === 1 ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttemptsForSlot; attempt++) {
        try {
          console.log(
            `[Gemini] Grading with model=${model}, keySlot=#${slot + 1}/${keyPool.length}, attempt=${attempt}`
          );
          const response = await ai.models.generateContent({
            model,
            contents: params.contents,
            config: params.config,
          });

          if (response && response.text) {
            slotCooldownUntil.delete(slot);
            return response;
          }
          throw new Error('Gemini returned an empty response text');
        } catch (err: any) {
          lastError = err;
          console.warn(
            `[Gemini] Failed model=${model}, keySlot=#${slot + 1}/${keyPool.length}:`,
            err?.status || err?.code || 'ERROR'
          );

          if (isInvalidKeyError(err)) {
            slotCooldownUntil.set(slot, Date.now() + 5 * 60 * 1000);
            break; // Immediately rotate to next key
          }

          if (isRateLimitError(err)) {
            slotCooldownUntil.set(slot, Date.now() + 60 * 1000);
            if (keyPool.length > 1) {
              break; // Immediately rotate to next key without delay
            }
          } else if (isTransientError(err)) {
            slotCooldownUntil.set(slot, Date.now() + 15 * 1000);
            if (keyPool.length > 1) {
              break; // Rotate immediately to another key
            }
          } else {
            break;
          }

          if (attempt < maxAttemptsForSlot) {
            await sleep(1400 + Math.floor(Math.random() * 400));
          }
        }
      }
    }

    // Brief backoff before switching to fallback model
    await sleep(600);
  }

  throw lastError;
}

export interface GradeRequestBody {
  topic?: {
    title?: string;
    vietnameseTitle?: string;
    grade?: string;
    cues?: string[];
    customPrompt?: string;
  };
  media?: {
    mimeType?: string;
    data?: string;
  };
  isVideo?: boolean;
  transcriptText?: string;
  studentInfo?: {
    name?: string;
    className?: string;
    school?: string;
  };
}

export async function evaluateSpeakingSubmission(body: GradeRequestBody) {
  const { topic, media, isVideo, transcriptText, studentInfo } = body || {};

  if (!topic || typeof topic.title !== 'string' || !topic.title.trim()) {
    const err: any = new Error('Missing valid speaking topic');
    err.httpStatus = 400;
    throw err;
  }

  const hasMedia = Boolean(media && typeof media.data === 'string' && media.data.length > 0);
  const hasTranscript = Boolean(typeof transcriptText === 'string' && transcriptText.trim().length > 0);

  if (!hasMedia && !hasTranscript) {
    const err: any = new Error('Missing speech audio/video media or transcript input');
    err.httpStatus = 400;
    throw err;
  }

  if (hasMedia && media!.data!.length > MAX_INLINE_MEDIA_BASE64_CHARS) {
    const err: any = new Error('Tệp âm thanh/video quá lớn. Vui lòng rút gọn hoặc dùng chế độ trích xuất MP3.');
    err.httpStatus = 413;
    throw err;
  }

  const safeCues = Array.isArray(topic.cues)
    ? topic.cues.filter((c): c is string => typeof c === 'string').slice(0, 10)
    : [];

  const promptText = `
You are an expert, encouraging Vietnamese High School English Speaking Examiner and Pedagogical Coach specializing in the Vietnam GDPT 2018 English curriculum (Grade 10, Grade 11 & Grade 12 - Trọn bộ Tiếng Anh THPT Cấp 3) targeting CEFR B1 / VSTEP Bậc 3 standards.

### CANDIDATE & TOPIC DETAILS:
- Candidate Name: ${studentInfo?.name || 'Học sinh'}
- Grade / Class: Lớp ${topic.grade || '10/11/12'} - ${studentInfo?.className || ''}
- School: ${studentInfo?.school || 'THPT'}
- Speaking Topic: "${topic.title}" (${topic.vietnameseTitle || ''})
- Target Speaking Duration: 1 to 5 minutes (thời gian nói chuẩn từ 1 đến 5 phút)
- Guiding Questions / Cues given to candidate:
${safeCues.map((cue, i) => `  ${i + 1}. ${cue}`).join('\n')}
${topic.customPrompt ? `- Custom Teacher Assignment Prompt: ${topic.customPrompt}` : ''}
- Submission Type: ${isVideo ? 'Video Recording (Evaluate linguistic speech AND non-verbal presentation)' : 'Audio Speaking Recording'}

### GDPT 2018 SPEAKING GRADING RUBRIC (Scale: 10.0 Total):
1. **Pronunciation & Fluency (max 3.0 pts)**:
   - Word stress in multi-syllable words (e.g., 'preserVAtion', 'suSTAINable', 'inDIvidual').
   - Consonant clusters and final ending sounds: /s/, /z/, /t/, /d/, /ed/, /θ/, /ð/.
   - Sentence intonation (rising for Yes/No, falling for Wh-questions/statements).
   - Natural pace, speech rhythm, pausing, minimizing long unnatural hesitations or "uhm/ah".
2. **Grammar & Accuracy (max 2.5 pts)**:
   - Tenses appropriate for Grade 10-12 (Present Simple, Past Simple, Present Perfect, Conditionals Type 1 & 2, Relative Clauses, Passive Voice, Reported Speech).
   - Subject-verb agreement, singular/plural nouns, article usage (a/an/the).
   - Sentence variety (compound and complex sentences with 'although', 'because', 'in order to').
3. **Vocabulary & Topic Relevance (max 2.5 pts)**:
   - Usage of Grade 10-12 textbook topical vocabulary & collocations (e.g., Global Success / Friends Global / Bright).
   - Appropriate register, avoiding over-reliance on repetitive basic words like 'good', 'bad', 'thing'.
4. **Coherence & Task Achievement (max 2.0 pts)**:
   - Fully addressing all prompt cues with clear explanation and personal examples.
   - Logical transitions & discourse markers ('Firstly', 'Furthermore', 'Consequently', 'On the other hand', 'To conclude').
   - Cohesive 3-part presentation structure: Introduction, Body points, Conclusion.
${isVideo ? `
5. **Bonus Non-Verbal / Video Delivery Assessment**:
   - Eye contact with the camera/audience.
   - Natural hand gestures, upright posture, and facial engagement.
   - Pacing, confidence, and voice projection.` : ''}

### REQUIRED OUTPUT:
Return valid JSON strictly matching the provided schema.
- All explanatory feedback, mistakes explanations, and tips must be in natural, constructive, and friendly Vietnamese (thầy cô giải thích tận tình, dễ hiểu, khích lệ tinh thần học sinh).
- Provide a full accurate transcription of the student's spoken words. Break it down into annotated tokens so we can highlight errors (grammar/pronunciation in red) and good vocabulary (in green) in the student's speech!
- Provide a high-scoring sample response (B1+/B2 level, 8.5-9.5 pts) for the exact same topic and cues with key collocations and Vietnamese explanations.
`;

  const contents: any[] = [];

  if (hasMedia) {
    contents.push({
      inlineData: {
        mimeType: media!.mimeType || (isVideo ? 'video/mp4' : 'audio/mpeg'),
        data: media!.data!,
      },
    });
  }

  if (hasTranscript) {
    contents.push({
      text: `Student transcript / supplementary text notes: "${transcriptText!.slice(0, 15000)}"`,
    });
  }

  contents.push({
    text: promptText,
  });

  const response = await generateContentWithKeyRotation({
    contents: contents.length === 1 ? contents[0] : { parts: contents },
    config: {
      systemInstruction:
        'You are a senior Vietnamese High School English examiner and coach following the GDPT 2018 curriculum for Grade 10, 11, 12 and CEFR B1 / VSTEP standards. Always return strictly valid JSON according to the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: {
            type: Type.NUMBER,
            description: 'Overall score on 10.0 scale, rounded to 1 decimal place (e.g. 7.5)',
          },
          cefrLevel: {
            type: Type.STRING,
            description:
              'CEFR & VSTEP level (e.g., "B1 - Thỏa mãn chuẩn Bậc 3 VSTEP", "A2+", "B1+", "B2")',
          },
          executiveSummary: {
            type: Type.OBJECT,
            properties: {
              english: { type: Type.STRING, description: 'Summary assessment in English' },
              vietnamese: { type: Type.STRING, description: 'Summary assessment in Vietnamese' },
            },
            required: ['english', 'vietnamese'],
          },
          rubricBreakdown: {
            type: Type.OBJECT,
            properties: {
              pronunciation: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER, description: 'Score out of 3.0' },
                  maxScore: { type: Type.NUMBER, description: '3.0' },
                  feedbackEn: { type: Type.STRING },
                  feedbackVi: { type: Type.STRING },
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['score', 'maxScore', 'feedbackVi'],
              },
              grammar: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER, description: 'Score out of 2.5' },
                  maxScore: { type: Type.NUMBER, description: '2.5' },
                  feedbackEn: { type: Type.STRING },
                  feedbackVi: { type: Type.STRING },
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['score', 'maxScore', 'feedbackVi'],
              },
              vocabulary: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER, description: 'Score out of 2.5' },
                  maxScore: { type: Type.NUMBER, description: '2.5' },
                  feedbackEn: { type: Type.STRING },
                  feedbackVi: { type: Type.STRING },
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['score', 'maxScore', 'feedbackVi'],
              },
              coherence: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER, description: 'Score out of 2.0' },
                  maxScore: { type: Type.NUMBER, description: '2.0' },
                  feedbackEn: { type: Type.STRING },
                  feedbackVi: { type: Type.STRING },
                  strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                  weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['score', 'maxScore', 'feedbackVi'],
              },
            },
            required: ['pronunciation', 'grammar', 'vocabulary', 'coherence'],
          },
          presentationDelivery: {
            type: Type.OBJECT,
            properties: {
              eyeContact: { type: Type.STRING, description: 'Feedback on eye contact with camera' },
              bodyLanguage: {
                type: Type.STRING,
                description: 'Feedback on gestures, posture, facial expression',
              },
              pacingAndConfidence: {
                type: Type.STRING,
                description: 'Feedback on confidence, speech pace and volume',
              },
              recommendationVi: {
                type: Type.STRING,
                description: 'Actionable delivery advice in Vietnamese',
              },
            },
          },
          transcription: {
            type: Type.OBJECT,
            properties: {
              fullText: {
                type: Type.STRING,
                description: 'Complete verbatim transcription of student speech',
              },
              annotatedTokens: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING },
                    type: {
                      type: Type.STRING,
                      description:
                        'One of: "normal", "error_grammar", "error_pronunciation", "good_vocab"',
                    },
                    note: {
                      type: Type.STRING,
                      description: 'Short explanation note if error or good vocab',
                    },
                  },
                  required: ['text', 'type'],
                },
              },
            },
            required: ['fullText'],
          },
          mistakes: {
            type: Type.ARRAY,
            description: 'Fix My Mistakes table items',
            items: {
              type: Type.OBJECT,
              properties: {
                studentSaid: { type: Type.STRING },
                betterWay: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description: 'Pronunciation, Grammar, Vocabulary, or Structure',
                },
                explanationVi: {
                  type: Type.STRING,
                  description: 'Clear pedagogical explanation in Vietnamese',
                },
              },
              required: ['studentSaid', 'betterWay', 'explanationVi'],
            },
          },
          sampleHighScoringResponse: {
            type: Type.OBJECT,
            properties: {
              targetBand: { type: Type.STRING, description: 'e.g. "B1+ / B2 (8.5 - 9.5 điểm)"' },
              script: {
                type: Type.STRING,
                description: 'Exemplary speaking script answering all topic cues',
              },
              highlightedVocab: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phrase: { type: Type.STRING },
                    meaningVi: { type: Type.STRING },
                    usageTip: { type: Type.STRING },
                  },
                  required: ['phrase', 'meaningVi'],
                },
              },
            },
            required: ['targetBand', 'script'],
          },
          gdptNextStepsTips: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-4 actionable practice tips for Vietnamese high school exams',
          },
        },
        required: [
          'overallScore',
          'cefrLevel',
          'executiveSummary',
          'rubricBreakdown',
          'transcription',
          'mistakes',
          'sampleHighScoringResponse',
          'gdptNextStepsTips',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  return JSON.parse(text);
}

export async function fetchGoogleDriveFile(fileId: string): Promise<{
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
}> {
  const trimmed = (fileId || '').trim();
  if (!DRIVE_FILE_ID_REGEX.test(trimmed)) {
    const err: any = new Error('Invalid Google Drive fileId format');
    err.httpStatus = 400;
    throw err;
  }

  const driveDownloadUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(trimmed)}`;

  const driveRes = await fetch(driveDownloadUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    },
  });

  if (!driveRes.ok) {
    const err: any = new Error(
      `Could not fetch file from Google Drive (Status ${driveRes.status}). Ensure the file is shared as "Anyone with the link can view".`
    );
    err.httpStatus = driveRes.status;
    throw err;
  }

  const contentType = driveRes.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    const err: any = new Error(
      'File requires Google authorization or is larger than 25MB (virus scan prompt). Please use direct file upload or record audio directly.'
    );
    err.httpStatus = 403;
    throw err;
  }

  const contentLengthHeader = Number(driveRes.headers.get('content-length') || 0);
  if (contentLengthHeader > MAX_DRIVE_BYTES) {
    const err: any = new Error('Google Drive file exceeds 35MB limit.');
    err.httpStatus = 413;
    throw err;
  }

  const arrayBuffer = await driveRes.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_DRIVE_BYTES) {
    const err: any = new Error('Google Drive file exceeds 35MB limit.');
    err.httpStatus = 413;
    throw err;
  }

  const buffer = Buffer.from(arrayBuffer);
  return {
    mimeType: contentType.split(';')[0].trim() || 'video/mp4',
    base64Data: buffer.toString('base64'),
    sizeBytes: buffer.length,
  };
}
