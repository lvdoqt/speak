import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Volume2,
  Download,
  Eye,
  Trash2,
  Loader2,
  Cloud,
  HardDrive,
  FileAudio,
  Search,
  RefreshCw,
} from 'lucide-react';
import { GradeResult } from '../types';
import {
  deleteSubmissionWithAudio,
  loadSubmissionMp3Blob,
} from '../services/firestoreService';
import { buildMp3Filename, downloadBlobFile } from '../utils/mp3Encoder';

interface SavedReportsViewProps {
  submissions: GradeResult[];
  isSignedIn: boolean;
  isLoading: boolean;
  onRefresh: () => void;
  onSignIn: () => void;
  onSelectResult: (result: GradeResult, audioUrl?: string) => void;
  onDeleteLocalResult: (id: string) => void;
  onDeletedCloudResult: (id: string) => void;
}

export const SavedReportsView: React.FC<SavedReportsViewProps> = ({
  submissions,
  isSignedIn,
  isLoading,
  onRefresh,
  onSignIn,
  onSelectResult,
  onDeleteLocalResult,
  onDeletedCloudResult,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'all' | '10' | '11' | '12'>('all');
  const [searchText, setSearchText] = useState<string>('');
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [audioBlobs, setAudioBlobs] = useState<Record<string, Blob>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [openPlayerId, setOpenPlayerId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const audioUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    return () => {
      Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const filtered = submissions.filter((item) => {
    if (gradeFilter !== 'all' && String(item.topicGrade) !== gradeFilter) return false;
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      return (
        item.topicTitle.toLowerCase().includes(q) ||
        (item.studentInfo?.name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const ensureAudioLoaded = async (item: GradeResult): Promise<{ blob?: Blob; url: string } | null> => {
    const id = item.id || '';
    if (item.localAudioUrl) {
      return { url: item.localAudioUrl };
    }
    if (audioUrls[id]) {
      return { blob: audioBlobs[id], url: audioUrls[id] };
    }
    if (!item.savedToCloud || !id) return null;

    setLoadingAudioId(id);
    try {
      const blob = await loadSubmissionMp3Blob(id);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      audioUrlsRef.current[id] = url;
      setAudioBlobs((prev) => ({ ...prev, [id]: blob }));
      setAudioUrls((prev) => ({ ...prev, [id]: url }));
      return { blob, url };
    } catch (err) {
      console.error('Error loading MP3:', err);
      return null;
    } finally {
      setLoadingAudioId(null);
    }
  };

  const handleTogglePlay = async (item: GradeResult) => {
    const id = item.id || '';
    if (openPlayerId === id) {
      setOpenPlayerId(null);
      return;
    }
    const loaded = await ensureAudioLoaded(item);
    if (loaded) {
      setOpenPlayerId(id);
    }
  };

  const handleDownloadMp3 = async (item: GradeResult) => {
    const loaded = await ensureAudioLoaded(item);
    if (!loaded) return;
    const filename = buildMp3Filename(
      item.studentInfo?.name || 'HocSinh',
      item.studentInfo?.className || 'THPT',
      item.topicTitle,
      item.timestamp
    );
    if (loaded.blob) {
      downloadBlobFile(loaded.blob, filename);
    } else if (loaded.url) {
      const res = await fetch(loaded.url);
      const blob = await res.blob();
      downloadBlobFile(blob, filename);
    }
  };

  const handleOpenReport = async (item: GradeResult) => {
    let url = item.localAudioUrl || (item.id ? audioUrls[item.id] : undefined);
    if (!url && item.hasAudio && item.savedToCloud && item.id) {
      const loaded = await ensureAudioLoaded(item);
      url = loaded?.url;
    }
    onSelectResult(item, url);
  };

  const handleDelete = async (item: GradeResult) => {
    const id = item.id || '';
    if (!id) return;
    if (item.savedToCloud) {
      try {
        await deleteSubmissionWithAudio(id);
        onDeletedCloudResult(id);
      } catch (err) {
        console.error('Failed to delete cloud submission:', err);
      }
    } else {
      onDeleteLocalResult(id);
    }
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            {isSignedIn ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span>Đã đồng bộ đám mây · Xem lại trên mọi thiết bị</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 text-amber-600" />
                <span>Đang lưu cục bộ trên máy này</span>
              </>
            )}
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 font-display">
            Kho Phiếu Chấm &amp; File MP3 Bài Nói ({submissions.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {isSignedIn ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Đồng bộ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <span>Đăng nhập Google để lưu lên lớp</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(['all', '10', '11', '12'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  gradeFilter === g
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g === 'all' ? 'Tất cả' : `Khối ${g}`}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm chủ đề..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="py-14 flex flex-col items-center justify-center text-xs text-slate-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            <span>Đang tải danh sách phiếu điểm...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-4 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-700">Chưa có phiếu chấm nào được lưu</div>
            <p className="text-xs text-slate-500">
              Hoàn thành một bài nói ở mục Luyện nói để lưu tự động phiếu điểm và file MP3 tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((item, idx) => {
              const id = item.id || `local-${idx}`;
              const audioUrl = item.localAudioUrl || audioUrls[id];
              const isPlayerOpen = openPlayerId === id && Boolean(audioUrl);

              return (
                <div key={id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-semibold text-indigo-700">Lớp {item.topicGrade}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.timestamp
                            ? new Date(item.timestamp).toLocaleString('vi-VN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Gần đây'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={item.savedToCloud ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                          {item.savedToCloud ? 'Đã gửi lên lớp' : 'Lưu trên máy'}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {item.topicTitle}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {item.executiveSummary.vietnamese}
                      </p>
                      {item.teacherNote && (
                        <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                          <strong>GV nhận xét:</strong> {item.teacherNote}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-center min-w-[64px] tabular-nums">
                        <div className="text-lg font-black font-display leading-none">
                          {item.overallScore.toFixed(1)}
                        </div>
                        <div className="text-[10px] text-slate-300 mt-0.5">/ 10.0</div>
                      </div>

                      {(item.hasAudio || item.localAudioUrl) && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTogglePlay(item)}
                            disabled={loadingAudioId === id}
                            className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                              isPlayerOpen
                                ? 'bg-indigo-600 text-white'
                                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                            }`}
                          >
                            {loadingAudioId === id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )}
                            <span>{isPlayerOpen ? 'Ẩn MP3' : 'Nghe MP3'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadMp3(item)}
                            disabled={loadingAudioId === id}
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Tải MP3</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenReport(item)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Mở phiếu chấm</span>
                      </button>

                      {confirmDeleteId === id ? (
                        <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-xl px-2 py-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="min-h-[36px] px-2.5 text-xs font-bold text-white bg-rose-600 rounded-lg cursor-pointer"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] px-2 text-xs text-slate-600 cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(id)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-400 cursor-pointer"
                          title="Xóa phiếu chấm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isPlayerOpen && audioUrl && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
                        <FileAudio className="w-4 h-4 text-indigo-600" />
                        <span>Bản thu MP3</span>
                      </div>
                      <audio controls src={audioUrl} className="w-full h-10" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
