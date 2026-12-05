import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Sparkles, 
  Clock, 
  HelpCircle, 
  Timer, 
  Play, 
  Pause, 
  RotateCcw, 
  PenTool, 
  CheckCircle2,
  Volume2
} from 'lucide-react';
import { Topic } from '../types';
import { CURRICULUM_TOPICS } from '../data/topics';
import { playChimeTone, speakText } from '../utils/audioUtils';

interface TopicSelectorProps {
  selectedTopic: Topic;
  onSelectTopic: (topic: Topic) => void;
  isCustomTopic: boolean;
  setIsCustomTopic: (val: boolean) => void;
  customTopicData: Topic;
  setCustomTopicData: React.Dispatch<React.SetStateAction<Topic>>;
}

export const TopicSelector: React.FC<TopicSelectorProps> = ({
  selectedTopic,
  onSelectTopic,
  isCustomTopic,
  setIsCustomTopic,
  customTopicData,
  setCustomTopicData,
}) => {
  const [activeGradeTab, setActiveGradeTab] = useState<'10' | '11' | '12' | 'custom'>('10');

  // Interactive 1-minute Preparation Countdown Timer
  const [prepSecondsLeft, setPrepSecondsLeft] = useState<number>(60);
  const [isPrepRunning, setIsPrepRunning] = useState<boolean>(false);

  useEffect(() => {
    let interval: any = null;
    if (isPrepRunning && prepSecondsLeft > 0) {
      interval = setInterval(() => {
        setPrepSecondsLeft((prev) => prev - 1);
      }, 1000);
    } else if (prepSecondsLeft === 0 && isPrepRunning) {
      setIsPrepRunning(false);
      playChimeTone('prep_finish');
    }
    return () => clearInterval(interval);
  }, [isPrepRunning, prepSecondsLeft]);

  const handleStartPrepTimer = () => {
    setIsPrepRunning(true);
  };

  const handlePausePrepTimer = () => {
    setIsPrepRunning(false);
  };

  const handleResetPrepTimer = () => {
    setIsPrepRunning(false);
    setPrepSecondsLeft(60);
  };

  const filteredTopics = CURRICULUM_TOPICS.filter((t) => t.grade === activeGradeTab);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Grade / Mode Tabs */}
      <div className="bg-slate-50/80 p-3 sm:p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 sm:gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setActiveGradeTab('10');
              setIsCustomTopic(false);
              const first10 = CURRICULUM_TOPICS.find((t) => t.grade === '10');
              if (first10) onSelectTopic(first10);
            }}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeGradeTab === '10' && !isCustomTopic
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lớp 10
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveGradeTab('11');
              setIsCustomTopic(false);
              const first11 = CURRICULUM_TOPICS.find((t) => t.grade === '11');
              if (first11) onSelectTopic(first11);
            }}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeGradeTab === '11' && !isCustomTopic
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lớp 11
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveGradeTab('12');
              setIsCustomTopic(false);
              const first12 = CURRICULUM_TOPICS.find((t) => t.grade === '12');
              if (first12) onSelectTopic(first12);
            }}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeGradeTab === '12' && !isCustomTopic
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lớp 12
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveGradeTab('custom');
              setIsCustomTopic(true);
              onSelectTopic(customTopicData);
            }}
            className={`min-h-[40px] flex items-center justify-center space-x-1 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              isCustomTopic
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" />
            <span>Đề tự do</span>
          </button>
        </div>

        <div className="flex items-center space-x-2 text-xs text-slate-500 font-medium">
          <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>SGK Global Success · Friends Global · Bright</span>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        {/* Topic Grid or Custom Topic Form */}
        {!isCustomTopic ? (
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Chọn Chủ Đề Nói Trong Chương Trình Lớp {activeGradeTab}
              </label>
              <span className="text-xs text-indigo-600 font-medium">
                {filteredTopics.length} chủ đề chuẩn GDPT 2018
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
              {filteredTopics.map((topic) => {
                const isSelected = selectedTopic.id === topic.id;
                return (
                  <button
                    key={topic.id}
                    onClick={() => {
                      onSelectTopic(topic);
                      handleResetPrepTimer();
                    }}
                    className={`text-left p-3.5 rounded-xl border transition-all relative ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-indigo-200 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-1.5 mb-1">
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {topic.unit}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400">
                          {topic.textbook}
                        </span>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                      )}
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 leading-snug line-clamp-1">
                      {topic.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {topic.vietnameseTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="bg-indigo-50/40 p-4 sm:p-5 rounded-xl border border-indigo-100 space-y-4">
            <div className="flex items-center space-x-2 text-indigo-900 font-bold text-sm">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>Nhập Đề Bài Kiểm Tra / Bài Tập Nói Của Giáo Viên</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên chủ đề tiếng Anh (Topic Title) *
                </label>
                <input
                  type="text"
                  value={customTopicData.title}
                  onChange={(e) => {
                    const updated = { ...customTopicData, title: e.target.value };
                    setCustomTopicData(updated);
                    onSelectTopic(updated);
                  }}
                  placeholder="Ví dụ: My Favorite Traditional Festival in Vietnam"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tiêu đề tiếng Việt (hoặc ghi chú giáo viên)
                </label>
                <input
                  type="text"
                  value={customTopicData.vietnameseTitle}
                  onChange={(e) => {
                    const updated = { ...customTopicData, vietnameseTitle: e.target.value };
                    setCustomTopicData(updated);
                    onSelectTopic(updated);
                  }}
                  placeholder="Ví dụ: Lễ hội truyền thống em yêu thích tại Việt Nam"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Các câu hỏi gợi ý / Cues (Mỗi câu trên 1 dòng)
              </label>
              <textarea
                rows={3}
                value={customTopicData.cues.join('\n')}
                onChange={(e) => {
                  const cues = e.target.value.split('\n').filter((c) => c.trim().length > 0);
                  const updated = { ...customTopicData, cues };
                  setCustomTopicData(updated);
                  onSelectTopic(updated);
                }}
                placeholder="What is the festival and when does it take place?&#10;What traditional food or activities are prepared?&#10;Why is this event meaningful to you?"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Selected Topic Detailed Cue Sheet & 1-Minute Prep Timer */}
        <div className="bg-slate-50 rounded-xl p-4 sm:p-5 border border-slate-200 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider bg-indigo-100/70 px-2 py-0.5 rounded">
                  {selectedTopic.unit} • Lớp {selectedTopic.grade}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {selectedTopic.textbook}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1 font-display">
                {selectedTopic.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {selectedTopic.vietnameseTitle}
              </p>
            </div>

            {/* Time Standards & Interactive 1-Min Prep Box */}
            <div className="flex items-center space-x-3 bg-white px-3.5 py-2.5 rounded-xl border border-slate-200/80 shadow-2xs self-start md:self-auto">
              <div className="flex items-center space-x-2 text-xs text-slate-600 pr-3 border-r border-slate-200">
                <Clock className="w-4 h-4 text-amber-500" />
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Thời gian nói</div>
                  <div className="font-semibold text-slate-800">1 - 5 Phút</div>
                </div>
              </div>

              {/* 1-Minute Prep Countdown Timer */}
              <div className="flex items-center space-x-2">
                <Timer className={`w-4 h-4 ${isPrepRunning ? 'text-indigo-600 animate-pulse' : 'text-slate-400'}`} />
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">1 Phút chuẩn bị</div>
                  <div className="font-mono font-bold text-slate-800 text-sm">
                    00:{prepSecondsLeft < 10 ? `0${prepSecondsLeft}` : prepSecondsLeft}
                  </div>
                </div>
                <div className="flex items-center space-x-1 pl-1">
                  {!isPrepRunning ? (
                    <button
                      onClick={handleStartPrepTimer}
                      title="Bắt đầu 1 phút chuẩn bị ý"
                      className="p-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  ) : (
                    <button
                      onClick={handlePausePrepTimer}
                      title="Tạm dừng"
                      className="p-1 rounded bg-amber-500 hover:bg-amber-600 text-white transition-colors"
                    >
                      <Pause className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    onClick={handleResetPrepTimer}
                    title="Đặt lại 1 phút"
                    className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Guiding Questions (Cues) */}
          <div>
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              <HelpCircle className="w-4 h-4 text-indigo-600" />
              <span>Gợi Ý Trả Lời &amp; Định Hướng Dàn Bài (Guiding Cues)</span>
            </div>
            <ul className="space-y-2">
              {selectedTopic.cues.map((cue, idx) => (
                <li key={idx} className="flex items-start space-x-2 text-xs sm:text-sm text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200/60">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed font-medium">{cue}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Suggested Vocabulary / Collocations from textbook */}
          {selectedTopic.keyVocabSuggestions && selectedTopic.keyVocabSuggestions.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Từ Vựng &amp; Collocations Trọng Tâm SGK (Tham Khảo Nâng Band)</span>
                </span>
                <span className="text-[11px] text-slate-400">Bấm loa để nghe phát âm</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedTopic.keyVocabSuggestions.map((item, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50/70 border border-emerald-200/70 text-xs text-emerald-900 font-medium group"
                  >
                    <span className="font-semibold text-emerald-950">{item.word}</span>
                    <span className="text-emerald-700/80 text-[11px]">({item.meaningVi})</span>
                    <button
                      type="button"
                      onClick={() => speakText(item.word)}
                      className="text-emerald-600 hover:text-emerald-800 transition-colors p-0.5"
                      title={`Nghe phát âm: ${item.word}`}
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
