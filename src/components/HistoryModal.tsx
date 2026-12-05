import React, { useState } from 'react';
import { X, History, Trash2, Calendar, Award, ExternalLink, Film, Mic, LinkIcon } from 'lucide-react';
import { GradeResult } from '../types';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  historyList: GradeResult[];
  onSelectResult: (result: GradeResult) => void;
  onClearHistory: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  historyList,
  onSelectResult,
  onClearHistory,
}) => {
  const [filterGrade, setFilterGrade] = useState<'all' | '10' | '11' | '12'>('all');

  if (!isOpen) return null;

  const filtered = historyList.filter((item) => {
    if (filterGrade === 'all') return true;
    return item.topicGrade === filterGrade;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 print:hidden">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                Lịch Sử Luyện Nói &amp; Bảng Điểm
              </h3>
              <p className="text-xs text-slate-500">
                {historyList.length} bài nói đã được chấm điểm trên thiết bị này
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="p-3 border-b border-slate-200/80 bg-white flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1.5 text-xs">
            <button
              onClick={() => setFilterGrade('all')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filterGrade === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả ({historyList.length})
            </button>
            <button
              onClick={() => setFilterGrade('10')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filterGrade === '10'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Khối 10
            </button>
            <button
              onClick={() => setFilterGrade('11')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filterGrade === '11'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Khối 11
            </button>
            <button
              onClick={() => setFilterGrade('12')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                filterGrade === '12'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Khối 12
            </button>
          </div>

          {historyList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (confirm('Bạn có chắc chắn muốn xóa toàn bộ lịch sử luyện nói?')) {
                  onClearHistory();
                }
              }}
              className="text-xs text-rose-600 hover:text-rose-800 flex items-center space-x-1 font-semibold p-1 hover:bg-rose-50 rounded"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa lịch sử</span>
            </button>
          )}
        </div>

        {/* List of submissions */}
        <div className="overflow-y-auto p-4 space-y-2.5 grow">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              Chưa có bài nói nào được lưu trong mục này.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={item.id || idx}
                onClick={() => {
                  onSelectResult(item);
                  onClose();
                }}
                className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 bg-white hover:bg-indigo-50/20 transition-all cursor-pointer flex items-center justify-between gap-3 group"
              >
                <div className="space-y-1 grow min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      Lớp {item.topicGrade}
                    </span>
                    <span className="flex items-center space-x-1 text-[11px] text-slate-400">
                      <Calendar className="w-3 h-3" />
                      <span>{item.timestamp ? new Date(item.timestamp).toLocaleString('vi-VN') : 'Gần đây'}</span>
                    </span>
                    {item.mediaType === 'video' && (
                      <span className="inline-flex items-center space-x-0.5 text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                        <Film className="w-2.5 h-2.5" />
                        <span>Video</span>
                      </span>
                    )}
                    {item.mediaType === 'audio' && (
                      <span className="inline-flex items-center space-x-0.5 text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                        <Mic className="w-2.5 h-2.5" />
                        <span>Audio</span>
                      </span>
                    )}
                    {item.mediaType === 'drive' && (
                      <span className="inline-flex items-center space-x-0.5 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        <LinkIcon className="w-2.5 h-2.5" />
                        <span>Drive</span>
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 group-hover:text-indigo-700 transition-colors truncate">
                    {item.topicTitle}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-1 italic">
                    "{item.executiveSummary.vietnamese}"
                  </p>
                </div>

                {/* Score pill */}
                <div className="text-right shrink-0">
                  <div className="font-mono font-black text-lg text-indigo-600">
                    {item.overallScore.toFixed(1)}
                    <span className="text-xs font-normal text-slate-400">/10</span>
                  </div>
                  <div className="text-[10px] font-bold text-slate-600 mt-0.5">
                    {item.cefrLevel.split('-')[0].trim()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
