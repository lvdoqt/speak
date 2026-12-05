import React, { useState, useEffect, useRef } from 'react';
import {
  Award,
  CheckCircle,
  AlertTriangle,
  Volume2,
  Square,
  Sparkles,
  Printer,
  Copy,
  Check,
  BookOpen,
  Eye,
  UserCheck,
  MessageSquare,
  RotateCcw,
  FileDown,
  Download,
  Loader2,
  FileAudio,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { GradeResult, StudentInfo } from '../types';
import { speakText, stopSpeaking, formatTime } from '../utils/audioUtils';
import { exportReportToPdf, exportReportToStandaloneHtml } from '../utils/pdfExport';
import { loadSubmissionMp3Blob } from '../services/firestoreService';
import { buildMp3Filename, downloadBlobFile } from '../utils/mp3Encoder';

interface GradingReportProps {
  result: GradeResult;
  studentInfo: StudentInfo;
  onPracticeAgain: () => void;
  initialAudioUrl?: string;
  onBack?: () => void;
  backLabel?: string;
}

export const GradingReport: React.FC<GradingReportProps> = ({
  result,
  studentInfo,
  onPracticeAgain,
  initialAudioUrl,
  onBack,
  backLabel,
}) => {
  const [isPlayingTTS, setIsPlayingTTS] = useState<boolean>(false);
  const [activeTTSText, setActiveTTSText] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [expandedRubric, setExpandedRubric] = useState<string | null>('pronunciation');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // MP3 audio playback / download state
  const [audioUrl, setAudioUrl] = useState<string | null>(
    initialAudioUrl || result.localAudioUrl || null
  );
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const createdUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setAudioUrl(initialAudioUrl || result.localAudioUrl || null);
    setAudioBlob(null);
    setAudioError(null);
    return () => {
      if (createdUrlRef.current) {
        URL.revokeObjectURL(createdUrlRef.current);
        createdUrlRef.current = null;
      }
    };
  }, [result.id, initialAudioUrl, result.localAudioUrl]);

  const effectiveStudent = result.studentInfo || studentInfo;
  const teacherName = effectiveStudent.teacherName || studentInfo.teacherName || 'Trần Thị Hằng';

  const handleLoadAudio = async (autoDownload = false) => {
    if (audioUrl && !autoDownload) return;
    if (audioBlob && autoDownload) {
      const filename = buildMp3Filename(
        effectiveStudent.name || 'HocSinh',
        effectiveStudent.className || '',
        result.topicTitle,
        result.timestamp
      );
      downloadBlobFile(audioBlob, filename);
      return;
    }

    // If we have a local/initial URL without a Blob object yet, fetch it into a Blob for download
    if (audioUrl && autoDownload) {
      try {
        const res = await fetch(audioUrl);
        const blob = await res.blob();
        setAudioBlob(blob);
        const filename = buildMp3Filename(
          effectiveStudent.name || 'HocSinh',
          effectiveStudent.className || '',
          result.topicTitle,
          result.timestamp
        );
        downloadBlobFile(blob, filename);
        return;
      } catch (err) {
        console.warn('Could not fetch local audio URL:', err);
      }
    }

    if (!result.hasAudio || !result.id) return;

    setIsLoadingAudio(true);
    setAudioError(null);
    try {
      const blob = await loadSubmissionMp3Blob(result.id);
      if (!blob) {
        setAudioError('Không tìm thấy tệp MP3 lưu trữ cho bài nói này.');
        return;
      }
      setAudioBlob(blob);
      const url = URL.createObjectURL(blob);
      createdUrlRef.current = url;
      setAudioUrl(url);

      if (autoDownload) {
        const filename = buildMp3Filename(
          effectiveStudent.name || 'HocSinh',
          effectiveStudent.className || '',
          result.topicTitle,
          result.timestamp
        );
        downloadBlobFile(blob, filename);
      }
    } catch (err: any) {
      setAudioError(err?.message || 'Không thể tải tệp MP3 từ máy chủ.');
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const handleSpeak = (text: string) => {
    if (isPlayingTTS && activeTTSText === text) {
      stopSpeaking();
      setIsPlayingTTS(false);
      setActiveTTSText(null);
      return;
    }

    setActiveTTSText(text);
    setIsPlayingTTS(true);
    speakText(text, () => {
      setIsPlayingTTS(false);
      setActiveTTSText(null);
    });
  };

  const reportDate = result.timestamp ? new Date(result.timestamp) : new Date();
  const reportDateVi = reportDate.toLocaleDateString('vi-VN');
  const reportDateSlug = reportDate.toISOString().slice(0, 10);

  // Direct PDF generation and download
  const handleSavePdf = async () => {
    setIsExportingPdf(true);
    setExportNotice(null);
    try {
      const rawStudent = (effectiveStudent.name || 'Student')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Student';
      const filename = `Speaking_Report_${rawStudent}_${reportDateSlug}.pdf`;
      await exportReportToPdf('printable-grading-report', filename, {
        studentName: effectiveStudent.name || 'Student',
        topicTitle: result.topicTitle,
        teacherName,
        dateLabel: reportDate.toLocaleDateString('en-GB'),
      });
      setExportNotice(`Đã xuất báo cáo PDF thành công (${filename})`);
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err: any) {
      console.error('PDF export error:', err);
      // Fallback: download standalone printable HTML
      exportReportToStandaloneHtml(
        'printable-grading-report',
        `Speaking_Report_${effectiveStudent.name || 'Student'}_${reportDateSlug}`
      );
      setExportNotice('Đã xuất tệp báo cáo dự phòng (mở để in hoặc lưu dưới dạng PDF)');
      setTimeout(() => setExportNotice(null), 5000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {}
    handleSavePdf();
  };

  const handleCopySummary = () => {
    const textToCopy = `
PHIẾU ĐÁNH GIÁ NÓI TIẾNG ANH THPT (GDPT 2018)
Học sinh: ${effectiveStudent.name || 'Học sinh'}${effectiveStudent.studentCode ? ` (Mã HS: ${effectiveStudent.studentCode})` : ''} - Lớp: ${effectiveStudent.className || ''} - Trường: ${effectiveStudent.school || 'THPT'}
Giáo viên chấm: ${teacherName}
Chủ đề: ${result.topicTitle} (Lớp ${result.topicGrade})
--------------------------------------------------
ĐIỂM TỔNG KẾT: ${result.overallScore} / 10.0
Quy đổi chuẩn: ${result.cefrLevel}

CHI TIẾT 4 TIÊU CHÍ (GDPT 2018):
1. Phát âm & Lưu loát (Pronunciation & Fluency): ${result.rubricBreakdown.pronunciation.score} / 3.0
2. Ngữ pháp & Độ chính xác (Grammar & Accuracy): ${result.rubricBreakdown.grammar.score} / 2.5
3. Từ vựng & Chủ đề (Vocabulary & Relevance): ${result.rubricBreakdown.vocabulary.score} / 2.5
4. Mạch lạc & Hoàn thành bài (Coherence & Task): ${result.rubricBreakdown.coherence.score} / 2.0

Nhận xét chung:
${result.executiveSummary.vietnamese}
    `.trim();

    navigator.clipboard.writeText(textToCopy);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  // Determine score color badge - high contrast for screen and 100% printer/PDF safe
  const getScoreBadgeClass = (score: number) => {
    return 'bg-slate-50 text-slate-950 border-slate-900 font-black';
  };

  const getScoreBadgeStyle = (score: number) => {
    return { 
      backgroundColor: '#f8fafc', 
      color: '#000000', 
      border: '2px solid #0f172a',
      fontWeight: 900 
    };
  };

  return (
    <div className="space-y-6">
      {/* Action Bar (Back, Save PDF, Print, Copy, Re-practice) */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs print:hidden space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-[40px] flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{backLabel || 'Quay lại'}</span>
              </button>
            )}
            <div className="text-xs sm:text-sm font-bold text-slate-800">
              Phiếu chấm GDPT 2018 · GV: {teacherName}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Export to PDF Button */}
            <button
              type="button"
              onClick={handleSavePdf}
              disabled={isExportingPdf}
              aria-label="Export performance feedback report to PDF"
              className="min-h-[40px] flex items-center space-x-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              title="Lưu phiếu đánh giá thành tài liệu PDF chuẩn A4"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang xuất PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  <span>Export to PDF</span>
                </>
              )}
            </button>

            {/* Print Fallback Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[40px] flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition-colors shadow-xs cursor-pointer"
              title="In trực tiếp hoặc lưu PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">In Phiếu Điểm</span>
            </button>

            {/* Standalone HTML File Button */}
            <button
              type="button"
              onClick={() =>
                exportReportToStandaloneHtml(
                  'printable-grading-report',
                  `Phieu_Diem_Noi_${effectiveStudent.name || 'HocSinh'}`
                )
              }
              className="min-h-[40px] flex items-center space-x-1 px-2.5 py-2 text-xs font-medium rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Tải tệp HTML độc lập để mở trên mọi máy"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Tải HTML</span>
            </button>

            {/* Copy Summary */}
            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[40px] flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
            >
              {copiedSummary ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{copiedSummary ? 'Đã sao chép' : 'Sao chép'}</span>
            </button>

            {/* Re-practice Button */}
            <button
              type="button"
              onClick={onPracticeAgain}
              className="min-h-[40px] flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Luyện Lại</span>
            </button>
          </div>
        </div>

        {/* MP3 Recording Bar (Screen-only playback & download) */}
        {(audioUrl || result.hasAudio) && (
          <div className="pt-3 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5 text-xs">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <FileAudio className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-slate-900">Bản ghi âm bài nói (.MP3)</div>
                <div className="text-[11px] text-slate-500">
                  {result.audioDurationSec ? `Thời lượng ${formatTime(result.audioDurationSec)}` : 'Âm thanh lưu trữ kèm phiếu chấm'}
                  {result.audioSizeBytes ? ` · ${(result.audioSizeBytes / 1024).toFixed(0)} KB` : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 grow sm:justify-end">
              {audioUrl ? (
                <audio controls src={audioUrl} className="h-10 w-full sm:w-64" />
              ) : (
                <button
                  type="button"
                  onClick={() => handleLoadAudio(false)}
                  disabled={isLoadingAudio}
                  className="min-h-[40px] flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  {isLoadingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  <span>{isLoadingAudio ? 'Đang tải MP3...' : 'Nghe bài nói MP3'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleLoadAudio(true)}
                disabled={isLoadingAudio}
                className="min-h-[40px] flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-indigo-600" />
                <span>Tải MP3</span>
              </button>
            </div>
          </div>
        )}

        {audioError && (
          <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {audioError}
          </div>
        )}

        {/* Toast / Export Notification */}
        {exportNotice && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center space-x-2 animate-in fade-in">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}
      </div>

      {/* Printable Evaluation Slip Document */}
      <div 
        id="printable-grading-report"
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-none print:shadow-none p-6 sm:p-8 space-y-8"
      >
        {/* Printable Official Header */}
        <div className="border-b-2 border-slate-900 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                BỘ GIÁO DỤC VÀ ĐÀO TẠO • CHƯƠNG TRÌNH GDPT 2018
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1 uppercase font-display">
                PHIẾU ĐÁNH GIÁ NĂNG LỰC NÓI TIẾNG ANH THPT
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Chuẩn đầu ra Bậc 3 (B1) Khung năng lực ngoại ngữ 6 bậc dùng cho Việt Nam (VSTEP / CEFR)
              </p>
            </div>

            {/* Candidate Box */}
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs space-y-1 sm:w-64">
              <div>
                <span className="text-slate-500">Thí sinh / Học sinh:</span>{' '}
                <strong className="text-slate-900">{effectiveStudent.name || 'Học sinh'}</strong>
              </div>
              {effectiveStudent.studentCode && (
                <div>
                  <span className="text-slate-500">Mã HS / STT:</span>{' '}
                  <strong className="text-slate-900 font-mono">{effectiveStudent.studentCode}</strong>
                </div>
              )}
              <div>
                <span className="text-slate-500">Lớp:</span>{' '}
                <strong className="text-slate-900">{effectiveStudent.className || '11/12'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Trường:</span>{' '}
                <strong className="text-slate-900">{effectiveStudent.school || 'THPT'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Giáo viên chấm:</span>{' '}
                <strong className="text-indigo-900">{teacherName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Ngày chấm:</span>{' '}
                <span className="text-slate-800">{reportDateVi}</span>
              </div>
              {result.videoFileName && (
                <div className="line-clamp-1">
                  <span className="text-slate-500">Tệp nộp:</span>{' '}
                  <span className="text-slate-800 font-mono text-[10px]">{result.videoFileName}</span>
                </div>
              )}
              {result.driveUrl && (
                <div className="line-clamp-1">
                  <span className="text-slate-500">Nguồn Drive:</span>{' '}
                  <span className="text-slate-800 font-mono text-[10px]">{result.driveUrl}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* TEACHER REVIEWED NOTE (IF PRESENT) */}
        {(result.status === 'reviewed' || result.teacherNote) && (
          <div className="bg-emerald-50/70 rounded-xl p-4 border border-emerald-200 space-y-1.5">
            <div className="flex items-center space-x-2 text-emerald-900 font-bold text-xs uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Xác nhận &amp; Nhận xét trực tiếp của Giáo viên ({teacherName})</span>
            </div>
            <p className="text-xs sm:text-sm text-emerald-950 font-medium leading-relaxed">
              {result.teacherNote || 'Giáo viên đã kiểm tra và duyệt điểm chính thức trên sổ điểm lớp.'}
            </p>
          </div>
        )}

        {/* TOPIC BANNER */}
        <div className="bg-indigo-50/60 rounded-xl p-4 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase text-indigo-700 tracking-wider">
              Chủ Đề Nói Đã Thực Hiện
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              {result.topicTitle}
            </h2>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 self-start sm:self-auto">
            Lớp {result.topicGrade} • Thang điểm 10.0
          </span>
        </div>

        {/* OVERALL SCORE & CEFR BADGE */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Big Score Card - High contrast, 100% printer-safe & PDF-safe */}
          <div 
            className="score-overall-box rounded-2xl p-6 flex flex-col justify-between shadow-sm"
            style={{ 
              backgroundColor: '#f8fafc', 
              border: '3px solid #0f172a', 
              color: '#000000' 
            }}
          >
            <div>
              <div className="flex items-center justify-between">
                <span 
                  className="text-xs font-black uppercase tracking-wider" 
                  style={{ color: '#000000', fontWeight: 900 }}
                >
                  ĐIỂM TỔNG KẾT BÀI NÓI (OVERALL)
                </span>
                <span 
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded uppercase"
                  style={{ 
                    backgroundColor: '#ffffff', 
                    color: '#000000', 
                    border: '1.5px solid #0f172a', 
                    fontWeight: 800 
                  }}
                >
                  Thang 10.0
                </span>
              </div>
              <div className="flex items-baseline space-x-2 mt-3">
                <span 
                  className="score-number text-6xl font-black font-display tracking-tight"
                  style={{ color: '#000000', fontWeight: 950 }}
                >
                  {result.overallScore.toFixed(1)}
                </span>
                <span className="font-black text-2xl" style={{ color: '#000000', fontWeight: 900 }}>
                  / 10.0
                </span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t-2" style={{ borderTop: '2px solid #cbd5e1' }}>
              <div className="text-[11px] uppercase font-black" style={{ color: '#000000', fontWeight: 900 }}>
                Quy Đổi Chuẩn Năng Lực (VSTEP / CEFR)
              </div>
              <div 
                className="inline-block mt-1 font-black text-sm px-3.5 py-1.5 rounded-lg shadow-2xs"
                style={{ 
                  backgroundColor: '#ffffff', 
                  color: '#000000', 
                  border: '2px solid #0f172a', 
                  fontWeight: 900 
                }}
              >
                {result.cefrLevel}
              </div>
            </div>
          </div>

          {/* Bilingual Executive Summary */}
          <div className="md:col-span-2 bg-slate-50 rounded-2xl p-5 sm:p-6 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center space-x-1.5">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <span>Nhận Xét Tổng Quát Của Giám Khảo (Examiner's Summary)</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                "{result.executiveSummary.vietnamese}"
              </p>
              <p className="text-xs text-slate-600 mt-2 italic leading-relaxed">
                "{result.executiveSummary.english}"
              </p>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>Được chấm bởi: Gemini Multimodal Assessment Engine</span>
              <span className="font-semibold text-indigo-600">Thang điểm GDPT 2018</span>
            </div>
          </div>
        </div>

        {/* 4 CRITERIA RUBRIC BREAKDOWN (GDPT 2018) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-tight flex items-center space-x-2">
              <Award className="w-5 h-5 text-indigo-600" />
              <span>Bảng Điểm Chi Tiết Theo 4 Tiêu Chí (GDPT 2018 Rubric)</span>
            </h3>
            <span className="text-xs text-slate-500 font-medium">Tổng 10.0 Điểm</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Criterion 1: Pronunciation & Fluency */}
            <div 
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                expandedRubric === 'pronunciation' ? 'border-indigo-600 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-500/20' : 'border-slate-200 bg-white hover:border-indigo-200'
              }`}
              onClick={() => setExpandedRubric(expandedRubric === 'pronunciation' ? null : 'pronunciation')}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500">Tiêu chí 1 (Max 3.0)</div>
                  <h4 className="font-bold text-sm text-slate-900 mt-0.5">Phát âm &amp; Lưu loát</h4>
                  <div className="text-[10px] text-slate-400">Pronunciation &amp; Fluency</div>
                </div>
                <div 
                  className={`px-2 py-1 rounded-lg border font-mono font-bold text-sm ${getScoreBadgeClass(result.rubricBreakdown.pronunciation.score)}`}
                  style={getScoreBadgeStyle(result.rubricBreakdown.pronunciation.score)}
                >
                  {result.rubricBreakdown.pronunciation.score} / 3.0
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                {result.rubricBreakdown.pronunciation.feedbackVi}
              </p>
            </div>

            {/* Criterion 2: Grammar & Accuracy */}
            <div 
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                expandedRubric === 'grammar' ? 'border-indigo-600 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-500/20' : 'border-slate-200 bg-white hover:border-indigo-200'
              }`}
              onClick={() => setExpandedRubric(expandedRubric === 'grammar' ? null : 'grammar')}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500">Tiêu chí 2 (Max 2.5)</div>
                  <h4 className="font-bold text-sm text-slate-900 mt-0.5">Ngữ pháp &amp; Độ chính xác</h4>
                  <div className="text-[10px] text-slate-400">Grammar &amp; Accuracy</div>
                </div>
                <div 
                  className={`px-2 py-1 rounded-lg border font-mono font-bold text-sm ${getScoreBadgeClass(result.rubricBreakdown.grammar.score)}`}
                  style={getScoreBadgeStyle(result.rubricBreakdown.grammar.score)}
                >
                  {result.rubricBreakdown.grammar.score} / 2.5
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                {result.rubricBreakdown.grammar.feedbackVi}
              </p>
            </div>

            {/* Criterion 3: Vocabulary & Relevance */}
            <div 
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                expandedRubric === 'vocabulary' ? 'border-indigo-600 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-500/20' : 'border-slate-200 bg-white hover:border-indigo-200'
              }`}
              onClick={() => setExpandedRubric(expandedRubric === 'vocabulary' ? null : 'vocabulary')}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500">Tiêu chí 3 (Max 2.5)</div>
                  <h4 className="font-bold text-sm text-slate-900 mt-0.5">Từ vựng &amp; Bám sát chủ đề</h4>
                  <div className="text-[10px] text-slate-400">Vocabulary &amp; Relevance</div>
                </div>
                <div 
                  className={`px-2 py-1 rounded-lg border font-mono font-bold text-sm ${getScoreBadgeClass(result.rubricBreakdown.vocabulary.score)}`}
                  style={getScoreBadgeStyle(result.rubricBreakdown.vocabulary.score)}
                >
                  {result.rubricBreakdown.vocabulary.score} / 2.5
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                {result.rubricBreakdown.vocabulary.feedbackVi}
              </p>
            </div>

            {/* Criterion 4: Coherence & Task Completion */}
            <div 
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                expandedRubric === 'coherence' ? 'border-indigo-600 bg-indigo-50/40 shadow-xs ring-1 ring-indigo-500/20' : 'border-slate-200 bg-white hover:border-indigo-200'
              }`}
              onClick={() => setExpandedRubric(expandedRubric === 'coherence' ? null : 'coherence')}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-500">Tiêu chí 4 (Max 2.0)</div>
                  <h4 className="font-bold text-sm text-slate-900 mt-0.5">Mạch lạc &amp; Hoàn thành đề</h4>
                  <div className="text-[10px] text-slate-400">Coherence &amp; Task</div>
                </div>
                <div 
                  className={`px-2 py-1 rounded-lg border font-mono font-bold text-sm ${getScoreBadgeClass(result.rubricBreakdown.coherence.score)}`}
                  style={getScoreBadgeStyle(result.rubricBreakdown.coherence.score)}
                >
                  {result.rubricBreakdown.coherence.score} / 2.0
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                {result.rubricBreakdown.coherence.feedbackVi}
              </p>
            </div>
          </div>

          {/* Expanded Criterion Feedback Details Drawer (Interactive screen view) */}
          {expandedRubric && (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 print:hidden no-pdf">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase">
                  Chi tiết tiêu chí: {
                    expandedRubric === 'pronunciation' ? 'Phát âm & Lưu loát' :
                    expandedRubric === 'grammar' ? 'Ngữ pháp & Độ chính xác' :
                    expandedRubric === 'vocabulary' ? 'Từ vựng & Chủ đề' : 'Mạch lạc & Bố cục'
                  }
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedRubric(null)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  Thu gọn
                </button>
              </div>

              {expandedRubric === 'pronunciation' && (
                <div className="text-xs space-y-2 text-slate-700">
                  <p>{result.rubricBreakdown.pronunciation.feedbackVi}</p>
                  {result.rubricBreakdown.pronunciation.feedbackEn && (
                    <p className="italic text-slate-500">{result.rubricBreakdown.pronunciation.feedbackEn}</p>
                  )}
                  {result.rubricBreakdown.pronunciation.weaknesses && result.rubricBreakdown.pronunciation.weaknesses.length > 0 && (
                    <div className="bg-rose-50 p-2.5 rounded-lg border border-rose-200 text-rose-800">
                      <strong>Cần khắc phục:</strong> {result.rubricBreakdown.pronunciation.weaknesses.join(' • ')}
                    </div>
                  )}
                </div>
              )}

              {expandedRubric === 'grammar' && (
                <div className="text-xs space-y-2 text-slate-700">
                  <p>{result.rubricBreakdown.grammar.feedbackVi}</p>
                  {result.rubricBreakdown.grammar.feedbackEn && (
                    <p className="italic text-slate-500">{result.rubricBreakdown.grammar.feedbackEn}</p>
                  )}
                  {result.rubricBreakdown.grammar.weaknesses && result.rubricBreakdown.grammar.weaknesses.length > 0 && (
                    <div className="bg-rose-50 p-2.5 rounded-lg border border-rose-200 text-rose-800">
                      <strong>Cần khắc phục:</strong> {result.rubricBreakdown.grammar.weaknesses.join(' • ')}
                    </div>
                  )}
                </div>
              )}

              {expandedRubric === 'vocabulary' && (
                <div className="text-xs space-y-2 text-slate-700">
                  <p>{result.rubricBreakdown.vocabulary.feedbackVi}</p>
                  {result.rubricBreakdown.vocabulary.feedbackEn && (
                    <p className="italic text-slate-500">{result.rubricBreakdown.vocabulary.feedbackEn}</p>
                  )}
                  {result.rubricBreakdown.vocabulary.weaknesses && result.rubricBreakdown.vocabulary.weaknesses.length > 0 && (
                    <div className="bg-rose-50 p-2.5 rounded-lg border border-rose-200 text-rose-800">
                      <strong>Cần khắc phục:</strong> {result.rubricBreakdown.vocabulary.weaknesses.join(' • ')}
                    </div>
                  )}
                </div>
              )}

              {expandedRubric === 'coherence' && (
                <div className="text-xs space-y-2 text-slate-700">
                  <p>{result.rubricBreakdown.coherence.feedbackVi}</p>
                  {result.rubricBreakdown.coherence.feedbackEn && (
                    <p className="italic text-slate-500">{result.rubricBreakdown.coherence.feedbackEn}</p>
                  )}
                  {result.rubricBreakdown.coherence.weaknesses && result.rubricBreakdown.coherence.weaknesses.length > 0 && (
                    <div className="bg-rose-50 p-2.5 rounded-lg border border-rose-200 text-rose-800">
                      <strong>Cần khắc phục:</strong> {result.rubricBreakdown.coherence.weaknesses.join(' • ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Complete 4-Criterion Detailed Breakdown for PDF & Print Output */}
          <div className="hidden print:block pdf-only space-y-2.5 pt-2">
            {(
              [
                { key: 'pronunciation', label: '1. Phát âm & Lưu loát (Pronunciation & Fluency)', data: result.rubricBreakdown.pronunciation, max: '3.0' },
                { key: 'grammar', label: '2. Ngữ pháp & Độ chính xác (Grammar & Accuracy)', data: result.rubricBreakdown.grammar, max: '2.5' },
                { key: 'vocabulary', label: '3. Từ vựng & Bám sát chủ đề (Vocabulary & Relevance)', data: result.rubricBreakdown.vocabulary, max: '2.5' },
                { key: 'coherence', label: '4. Mạch lạc & Hoàn thành đề (Coherence & Task)', data: result.rubricBreakdown.coherence, max: '2.0' },
              ] as const
            ).map((item) => (
              <div key={item.key} className="rubric-card bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span>{item.label}</span>
                  <span className="font-mono">{item.data.score} / {item.max}</span>
                </div>
                <p className="text-slate-700 leading-relaxed">{item.data.feedbackVi}</p>
                {item.data.feedbackEn && (
                  <p className="italic text-slate-500 leading-relaxed">{item.data.feedbackEn}</p>
                )}
                {item.data.strengths && item.data.strengths.length > 0 && (
                  <div className="text-emerald-800">
                    <strong>Điểm mạnh:</strong> {item.data.strengths.join(' · ')}
                  </div>
                )}
                {item.data.weaknesses && item.data.weaknesses.length > 0 && (
                  <div className="text-rose-800">
                    <strong>Cần khắc phục:</strong> {item.data.weaknesses.join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* BONUS NON-VERBAL / PRESENTATION DELIVERY (IF VIDEO OR EVALUATED) */}
        {result.presentationDelivery && (
          <div className="bg-blue-50/50 rounded-xl p-5 border border-blue-200 space-y-3">
            <div className="flex items-center space-x-2 text-blue-900 font-bold text-sm">
              <Eye className="w-4 h-4 text-blue-600" />
              <span>Đánh Giá Phong Thái Thuyết Trình &amp; Phi Ngôn Từ (Non-Verbal &amp; Body Language)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-white p-3 rounded-lg border border-blue-100">
                <span className="font-bold text-slate-800 block mb-1">Giao tiếp ánh mắt (Eye Contact):</span>
                <span className="text-slate-600">{result.presentationDelivery.eyeContact || 'Tốt'}</span>
              </div>
              <div className="bg-white p-3 rounded-lg border border-blue-100">
                <span className="font-bold text-slate-800 block mb-1">Ngôn ngữ cơ thể (Body Language):</span>
                <span className="text-slate-600">{result.presentationDelivery.bodyLanguage || 'Tự nhiên'}</span>
              </div>
              <div className="bg-white p-3 rounded-lg border border-blue-100">
                <span className="font-bold text-slate-800 block mb-1">Tự tin &amp; Âm lượng (Pacing):</span>
                <span className="text-slate-600">{result.presentationDelivery.pacingAndConfidence || 'Rõ ràng'}</span>
              </div>
            </div>

            {result.presentationDelivery.recommendationVi && (
              <p className="text-xs text-blue-950 font-medium">
                💡 <strong>Lời khuyên phong thái:</strong> {result.presentationDelivery.recommendationVi}
              </p>
            )}
          </div>
        )}

        {/* FULL TRANSCRIPTION WITH COLORED ERROR & VOCAB HIGHLIGHTS */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-tight flex items-center space-x-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              <span>Bản Chép Lời &amp; Nhận Diện Lỗi Trực Tiếp (Annotated Transcript)</span>
            </h3>
            <div className="flex items-center space-x-3 text-xs">
              <span className="flex items-center space-x-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="text-slate-600">Lỗi sai</span>
              </span>
              <span className="flex items-center space-x-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-slate-600">Từ vựng tốt</span>
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-5 bg-slate-50 rounded-xl border border-slate-200 text-sm sm:text-base leading-relaxed text-slate-800 font-sans">
            {result.transcription.annotatedTokens && result.transcription.annotatedTokens.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 items-center">
                {result.transcription.annotatedTokens.map((token, idx) => {
                  if (token.type === 'error_grammar' || token.type === 'error_pronunciation') {
                    return (
                      <span
                        key={idx}
                        title={token.note || 'Lỗi phát âm / ngữ pháp'}
                        className="inline-block px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border-b-2 border-rose-400 font-semibold cursor-help"
                      >
                        {token.text}
                      </span>
                    );
                  }
                  if (token.type === 'good_vocab') {
                    return (
                      <span
                        key={idx}
                        title={token.note || 'Collocation / từ vựng hay chuẩn B1+/B2'}
                        className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border-b-2 border-emerald-500 font-semibold cursor-help"
                      >
                        {token.text}
                      </span>
                    );
                  }
                  return <span key={idx}>{token.text}</span>;
                })}
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{result.transcription.fullText}</p>
            )}
          </div>
        </div>

        {/* FIX MY MISTAKES TABLE */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-tight flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <span>Bảng Sửa Lỗi Chi Tiết ("Fix My Mistakes" Table)</span>
            </h3>
            <span className="text-xs text-slate-500">
              {result.mistakes.length} lỗi cần lưu ý
            </span>
          </div>

          {result.mistakes.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="p-3 sm:p-3.5">Học sinh đã nói (Student Said)</th>
                    <th className="p-3 sm:p-3.5">Cách nói chuẩn xác (Better Way)</th>
                    <th className="p-3 sm:p-3.5">Giải thích chi tiết (Tiếng Việt)</th>
                    <th className="p-3 sm:p-3.5 text-center print:hidden">Luyện nghe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {result.mistakes.map((mistake, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3 sm:p-3.5 font-medium text-rose-700 bg-rose-50/30">
                        "{mistake.studentSaid}"
                      </td>
                      <td className="p-3 sm:p-3.5 font-bold text-emerald-700 bg-emerald-50/30">
                        "{mistake.betterWay}"
                      </td>
                      <td className="p-3 sm:p-3.5 text-slate-700 leading-relaxed">
                        {mistake.explanationVi}
                      </td>
                      <td className="p-3 sm:p-3.5 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => handleSpeak(mistake.betterWay)}
                          className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 transition-colors"
                          title="Nghe cách phát âm chuẩn"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>Tuyệt vời! Không phát hiện lỗi ngữ pháp hay phát âm nghiêm trọng nào.</span>
            </div>
          )}
        </div>

        {/* SAMPLE HIGH-SCORING RESPONSE (B1+/B2 LEVEL) */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-tight flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <span>Bài Mẫu Điểm Cao Chuẩn GDPT 2018 ({result.sampleHighScoringResponse.targetBand})</span>
              </h3>
              <p className="text-xs text-slate-500">
                Bài nói mẫu B1+/B2 trả lời đầy đủ các gợi ý đề bài kèm từ vựng nâng band
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleSpeak(result.sampleHighScoringResponse.script)}
              className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-colors shadow-xs self-start sm:self-auto print:hidden"
            >
              {isPlayingTTS && activeTTSText === result.sampleHighScoringResponse.script ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Dừng nghe</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Luyện Nghe Cả Bài Mẫu (TTS)</span>
                </>
              )}
            </button>
          </div>

          <div className="p-5 bg-indigo-50/40 rounded-xl border border-indigo-200/80 text-sm leading-relaxed text-slate-800 space-y-4">
            <p className="whitespace-pre-wrap font-medium">
              {result.sampleHighScoringResponse.script}
            </p>

            {/* Highlighted Vocabulary in Sample */}
            {result.sampleHighScoringResponse.highlightedVocab && result.sampleHighScoringResponse.highlightedVocab.length > 0 && (
              <div className="pt-3 border-t border-indigo-200/60">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-900 mb-2">
                  Từ Vựng &amp; Collocations Cần Học Từ Bài Mẫu:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {result.sampleHighScoringResponse.highlightedVocab.map((vocab, i) => (
                    <div key={i} className="bg-white p-2.5 rounded-lg border border-indigo-100 text-xs">
                      <div className="font-bold text-indigo-950 flex items-center justify-between">
                        <span>{vocab.phrase}</span>
                        <button
                          type="button"
                          onClick={() => handleSpeak(vocab.phrase)}
                          className="text-indigo-600 hover:text-indigo-800 print:hidden"
                        >
                          <Volume2 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-slate-600 mt-0.5">{vocab.meaningVi}</div>
                      {vocab.usageTip && (
                        <div className="text-[10px] text-slate-400 mt-1 italic">{vocab.usageTip}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* GDPT 2018 NEXT STEPS COACHING TIPS */}
        {result.gdptNextStepsTips && result.gdptNextStepsTips.length > 0 && (
          <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-3">
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-sm">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>Lời Khuyên Ôn Tập Cho Các Bài Kiểm Tra Nói Định Kỳ THPT</span>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
              {result.gdptNextStepsTips.map((tip, i) => (
                <li key={i} className="flex items-start space-x-2">
                  <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    ✓
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* OFFICIAL TEACHER SIGNATURE AREA FOR PRINT */}
        <div className="pt-8 border-t border-slate-300 grid grid-cols-2 text-center text-xs">
          <div>
            <div className="font-bold text-slate-700 uppercase">HỌC SINH KÝ TÊN</div>
            <div className="text-slate-400 text-[11px] mt-1">(Xác nhận đã xem phiếu điểm)</div>
            <div className="h-16 flex items-end justify-center pb-2">
              <span className="font-serif italic text-slate-700 text-sm">
                {effectiveStudent.name || 'Học sinh'}
              </span>
            </div>
            <div className="font-semibold text-slate-900 border-t border-slate-300 pt-1 w-44 mx-auto">
              {effectiveStudent.name || 'Học sinh'}
            </div>
          </div>
          <div>
            <div className="font-bold text-slate-700 uppercase">GIÁO VIÊN BỘ MÔN / GIÁM KHẢO</div>
            <div className="text-slate-400 text-[11px] mt-1">(Ký và ghi rõ họ tên)</div>
            <div className="h-16 flex items-end justify-center pb-2">
              <span className="font-serif italic font-bold text-indigo-900 text-lg">
                {teacherName}
              </span>
            </div>
            <div className="font-semibold text-slate-900 border-t border-slate-300 pt-1 w-48 mx-auto">
              GV: {teacherName}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Export to PDF Action Footer (Screen only) */}
      <div className="print:hidden bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-bold text-slate-900">
            Lưu trữ hồ sơ luyện nói của bạn
          </div>
          <p className="text-xs text-slate-500">
            Xuất đầy đủ điểm 4 tiêu chí GDPT 2018, bản chép lời phân tích lỗi, bài mẫu B1+/B2 và chữ ký xác nhận thành tệp PDF chuẩn A4.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSavePdf}
          disabled={isExportingPdf}
          className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        >
          {isExportingPdf ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Exporting PDF...</span>
            </>
          ) : (
            <>
              <FileDown className="w-4 h-4" />
              <span>Export to PDF</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
