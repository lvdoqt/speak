import { Mp3Encoder } from '@breezystack/lamejs';
import { EncodedMp3Data, GradeResult } from '../types';
import { fileToBase64 } from './audioUtils';

function floatToInt16(samples: Float32Array): Int16Array {
  const output = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    output[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return output;
}

/**
 * Downmix AudioBuffer to mono and resample to targetSampleRate (22050Hz) for crisp, compact speech MP3.
 */
async function resampleToMono(buffer: AudioBuffer, targetSampleRate: number): Promise<Float32Array> {
  const duration = buffer.duration;
  const targetLength = Math.max(1, Math.ceil(duration * targetSampleRate));

  if (typeof OfflineAudioContext !== 'undefined') {
    const offlineCtx = new OfflineAudioContext(1, targetLength, targetSampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(offlineCtx.destination);
    source.start(0);
    const rendered = await offlineCtx.startRendering();
    return rendered.getChannelData(0);
  }

  // Fallback manual linear downmix/resample
  const input = buffer.getChannelData(0);
  const ratio = buffer.sampleRate / targetSampleRate;
  const out = new Float32Array(targetLength);
  for (let i = 0; i < targetLength; i++) {
    const idx = Math.min(input.length - 1, Math.floor(i * ratio));
    out[i] = input[idx];
  }
  return out;
}

/**
 * Convert any recorded audio blob or uploaded audio/video file into a real standard MP3 (audio/mpeg).
 * Automatically optimizes bitrate (48kbps for <= 3 min, 32kbps for longer) so files stay compact for cloud storage.
 */
export async function encodeMediaToMp3(source: Blob | File): Promise<EncodedMp3Data> {
  const arrayBuffer = await source.arrayBuffer();
  const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioContextClass();

  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const durationSec = Math.max(1, Math.round(decoded.duration));

    // If source is already a compact MP3 under 3.0 MB, preserve it directly without re-encoding
    const isAlreadyMp3 =
      source.type === 'audio/mpeg' ||
      source.type === 'audio/mp3' ||
      (source instanceof File && source.name.toLowerCase().endsWith('.mp3'));

    if (isAlreadyMp3 && source.size <= 3_000_000) {
      const mp3Blob = source.type === 'audio/mpeg' ? source : new Blob([arrayBuffer], { type: 'audio/mpeg' });
      const base64 = await fileToBase64(mp3Blob);
      return {
        blob: mp3Blob,
        base64,
        mimeType: 'audio/mpeg',
        sizeBytes: mp3Blob.size,
        durationSec,
      };
    }

    const sampleRate = 22050;
    const kbps = durationSec > 210 ? 32 : 48;
    const monoSamples = await resampleToMono(decoded, sampleRate);
    const pcm16 = floatToInt16(monoSamples);

    const mp3Encoder = new Mp3Encoder(1, sampleRate, kbps);
    const mp3Chunks: BlobPart[] = [];
    const blockSize = 1152;

    for (let i = 0; i < pcm16.length; i += blockSize) {
      const slice = pcm16.subarray(i, i + blockSize);
      const mp3buf = mp3Encoder.encodeBuffer(slice);
      if (mp3buf.length > 0) {
        mp3Chunks.push(new Uint8Array(mp3buf));
      }
    }

    const flushed = mp3Encoder.flush();
    if (flushed.length > 0) {
      mp3Chunks.push(new Uint8Array(flushed));
    }

    const mp3Blob = new Blob(mp3Chunks, { type: 'audio/mpeg' });
    const base64 = await fileToBase64(mp3Blob);

    return {
      blob: mp3Blob,
      base64,
      mimeType: 'audio/mpeg',
      sizeBytes: mp3Blob.size,
      durationSec,
    };
  } finally {
    audioCtx.close().catch(() => {});
  }
}

export function slugifyFilenamePart(value: string): string {
  return (value || 'HocSinh')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'HocSinh';
}

export function buildMp3Filename(studentName: string, className: string, topicTitle: string, dateIso?: string): string {
  const datePart = (dateIso ? new Date(dateIso) : new Date()).toISOString().slice(0, 10);
  const namePart = slugifyFilenamePart(studentName);
  const classPart = slugifyFilenamePart(className);
  const topicPart = slugifyFilenamePart(topicTitle).slice(0, 28);
  return `BaiNoi_${classPart}_${namePart}_${topicPart}_${datePart}.mp3`;
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const text = String(value ?? '');
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Export submissions gradebook as UTF-8 BOM CSV compatible with Excel / Google Sheets / vnEdu.
 */
export function exportGradebookCsv(submissions: GradeResult[], fileLabel = 'Bang_Diem_Noi_Tieng_Anh'): void {
  const headers = [
    'STT',
    'Mã HS',
    'Họ và Tên',
    'Lớp',
    'Khối',
    'Trường',
    'Chủ đề nói',
    'Điểm Tổng (10)',
    'Chuẩn CEFR/VSTEP',
    'Phát âm (3.0)',
    'Ngữ pháp (2.5)',
    'Từ vựng (2.5)',
    'Mạch lạc (2.0)',
    'Trạng thái duyệt',
    'Ghi chú GV',
    'Có file MP3',
    'Thời gian nộp',
  ];

  const rows = submissions.map((s, idx) => [
    idx + 1,
    s.studentInfo?.studentCode || '',
    s.studentInfo?.name || 'Học sinh',
    s.studentInfo?.className || '',
    s.topicGrade || s.studentInfo?.grade || '',
    s.studentInfo?.school || '',
    s.topicTitle,
    s.overallScore.toFixed(1),
    s.cefrLevel,
    s.rubricBreakdown.pronunciation.score.toFixed(1),
    s.rubricBreakdown.grammar.score.toFixed(1),
    s.rubricBreakdown.vocabulary.score.toFixed(1),
    s.rubricBreakdown.coherence.score.toFixed(1),
    s.status === 'reviewed' ? 'GV đã duyệt' : 'AI đã chấm',
    s.teacherNote || '',
    s.hasAudio ? 'Có MP3' : 'Không',
    s.timestamp ? new Date(s.timestamp).toLocaleString('vi-VN') : '',
  ]);

  const csvBody = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  // Prepend UTF-8 BOM so Excel opens Vietnamese accents cleanly
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const dateSlug = new Date().toISOString().slice(0, 10);
  downloadBlobFile(blob, `${fileLabel}_${dateSlug}.csv`);
}

export interface StudentSummaryRow {
  studentCode: string;
  fullName: string;
  className: string;
  grade: string;
  school: string;
  submissionCount: number;
  highestScore: number | null;
  latestScore: number | null;
  latestTopic: string;
  latestDate: string;
  statusLabel: string;
}

export function exportStudentSummaryCsv(rows: StudentSummaryRow[], classLabel = 'TatCaLop'): void {
  const headers = [
    'STT',
    'Mã HS',
    'Họ và Tên',
    'Lớp',
    'Khối',
    'Trường',
    'Trạng thái nộp',
    'Số bài đã nộp',
    'Điểm cao nhất',
    'Điểm gần nhất',
    'Chủ đề gần nhất',
    'Ngày nộp gần nhất',
  ];

  const csvRows = rows.map((r, idx) => [
    idx + 1,
    r.studentCode,
    r.fullName,
    r.className,
    r.grade,
    r.school,
    r.statusLabel,
    r.submissionCount,
    r.highestScore !== null ? r.highestScore.toFixed(1) : '',
    r.latestScore !== null ? r.latestScore.toFixed(1) : '',
    r.latestTopic,
    r.latestDate,
  ]);

  const csvBody = [
    headers.map(escapeCsvCell).join(','),
    ...csvRows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const dateSlug = new Date().toISOString().slice(0, 10);
  downloadBlobFile(blob, `TongHop_Diem_${slugifyFilenamePart(classLabel)}_${dateSlug}.csv`);
}
