import React, { useState, useEffect } from 'react';
import { Volume2, Square, ChevronDown, ChevronUp } from 'lucide-react';
import { speakText, stopSpeaking } from '../utils/audioUtils';

type TipCategory = 'all' | 'pronunciation' | 'confidence';

interface SpeakingTip {
  id: string;
  index: string;
  category: 'pronunciation' | 'confidence';
  categoryLabel: string;
  cefrTag: string;
  title: string;
  action: string;
  examplePhrase: string;
  cueNote: string;
}

const SPEAKING_TIPS: SpeakingTip[] = [
  {
    id: 'ending-sounds',
    index: '01',
    category: 'pronunciation',
    categoryLabel: 'Phát âm',
    cefrTag: 'CEFR B1 · Âm cuối',
    title: 'Bật rõ âm cuối /s/, /z/, /t/, /d/ và đuôi -ed',
    action:
      'Đừng nuốt phụ âm cuối ở danh từ số nhiều và thì quá khứ. Chậm lại 10% ở cuối từ khóa giúp giám khảo nghe rõ ngữ pháp ngay lập tức.',
    examplePhrase: 'Global warming affects millions of lives and requires urgent action.',
    cueNote: 'Tập trung bật rõ: affects /s/, lives /z/, requires /z/',
  },
  {
    id: 'word-stress',
    index: '02',
    category: 'pronunciation',
    categoryLabel: 'Phát âm',
    cefrTag: 'CEFR B1 · Trọng âm',
    title: 'Nhấn đúng trọng âm từ học thuật Lớp 11–12',
    action:
      'Kéo dài và nâng nhẹ cao độ ở âm tiết mang trọng âm (đặc biệt đuôi -tion, -ic, -ity) thay vì đọc đều các âm tiết như tiếng Việt.',
    examplePhrase: 'Sustainable development supports environmental preservation in our community.',
    cueNote: 'Nhấn mạnh: suSTAINable · deVELopment · preserVAtion',
  },
  {
    id: 'chunking-intonation',
    index: '03',
    category: 'pronunciation',
    categoryLabel: 'Phát âm',
    cefrTag: 'CEFR B1 · Ngữ điệu',
    title: 'Ngắt nhịp theo cụm ý & hạ giọng cuối câu',
    action:
      'Chia câu thành 2–3 cụm ngắn thay vì đọc từng từ rời rạc. Lên giọng nhẹ ở mệnh đề nối và hạ giọng dứt khoát khi kết thúc câu trần thuật.',
    examplePhrase: 'In my opinion, balancing study and leisure helps high school students stay healthy.',
    cueNote: 'Ngắt tự nhiên: In my opinion, / balancing study and leisure / ...',
  },
  {
    id: 'buying-time',
    index: '04',
    category: 'confidence',
    categoryLabel: 'Tự tin & Trôi chảy',
    cefrTag: 'CEFR B1 · Xử lý ngập ngừng',
    title: 'Dùng cụm nối tự nhiên thay cho "ờ / ừm"',
    action:
      'Khi cần 2 giây suy nghĩ ý tiếp theo, giữ luồng nói liên tục bằng cụm dẫn B1 thay vì im lặng đột ngột để bảo toàn điểm Fluency.',
    examplePhrase: "That's a great question. From my perspective, the main benefit is independence.",
    cueNote: 'Cụm dự phòng: Well, to be honest... / Let me think for a second...',
  },
  {
    id: 'pee-formula',
    index: '05',
    category: 'confidence',
    categoryLabel: 'Tự tin & Trôi chảy',
    cefrTag: 'CEFR B1 · Bố cục 3 bước',
    title: 'Áp dụng công thức P.E.E cho mọi ý gợi ý',
    action:
      'Tránh bí ý giữa chừng bằng khung Point (nêu ý chính) → Explain (giải thích lý do) → Example (ví dụ thực tế của bản thân hoặc trường lớp).',
    examplePhrase: 'Firstly, joining school clubs builds teamwork because students solve real problems together.',
    cueNote: 'Mỗi cue nói 2–3 câu theo khung P.E.E sẽ đạt chuẩn 1–3 phút',
  },
  {
    id: 'paraphrase-calm',
    index: '06',
    category: 'confidence',
    categoryLabel: 'Tự tin & Trôi chảy',
    cefrTag: 'CEFR B1 · Ứng biến',
    title: 'Diễn đạt vòng khi quên từ & giữ ánh mắt vững',
    action:
      'Quên một từ vựng không làm mất điểm B1 nếu bạn mô tả lại bằng từ quen thuộc. Nếu nói nhầm, sửa nhẹ một lần và tiếp tục tự tin.',
    examplePhrase: "What I mean is, it's a type of clean energy that comes directly from sunlight.",
    cueNote: 'Nhìn thẳng ống kính, giữ vai thẳng và tốc độ nói ổn định',
  },
];

export const SpeakingTipsSection: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<TipCategory>('all');
  const [playingTipId, setPlayingTipId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const filteredTips =
    activeFilter === 'all'
      ? SPEAKING_TIPS
      : SPEAKING_TIPS.filter((tip) => tip.category === activeFilter);

  const handleTogglePlay = (tip: SpeakingTip) => {
    if (playingTipId === tip.id) {
      stopSpeaking();
      setPlayingTipId(null);
      return;
    }

    setPlayingTipId(tip.id);
    speakText(tip.examplePhrase, () => {
      setPlayingTipId((current) => (current === tip.id ? null : current));
    });
  };

  return (
    <section
      aria-labelledby="speaking-tips-heading"
      className="print:hidden bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* Header Toolbar */}
      <div className="px-5 py-4 sm:px-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>Tips luyện nói nhanh</span>
            <span aria-hidden="true">·</span>
            <span>Lớp 11 &amp; 12 THPT</span>
            <span aria-hidden="true">·</span>
            <span>Chiến lược CEFR B1</span>
          </div>
          <h2
            id="speaking-tips-heading"
            className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 font-display text-balance"
          >
            Mẹo Cải Thiện Phát Âm &amp; Tăng Sự Tự Tin Trước Khi Nói
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
          {/* Interactive Segmented Filter */}
          <div
            role="tablist"
            aria-label="Lọc mẹo luyện nói"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'all'}
              onClick={() => {
                setActiveFilter('all');
                if (!isExpanded) setIsExpanded(true);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                activeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả (6)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'pronunciation'}
              onClick={() => {
                setActiveFilter('pronunciation');
                if (!isExpanded) setIsExpanded(true);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                activeFilter === 'pronunciation'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Phát âm (3)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === 'confidence'}
              onClick={() => {
                setActiveFilter('confidence');
                if (!isExpanded) setIsExpanded(true);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                activeFilter === 'confidence'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tự tin &amp; B1 (3)
            </button>
          </div>

          {/* Collapse / Expand Action */}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <span>{isExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Tips Grid (Hairline Architectural Cells — No Nested Cards) */}
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200/80">
          {filteredTips.map((tip) => {
            const isPlaying = playingTipId === tip.id;

            return (
              <article
                key={tip.id}
                className="bg-white p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  {/* Unboxed Metadata Line */}
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                      {tip.index}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{tip.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tip.cefrTag}</span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {tip.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {tip.action}
                  </p>
                </div>

                {/* Actionable Spoken Model & Practice Audio */}
                <div className="pt-3.5 border-t border-slate-100 space-y-2.5">
                  <p className="text-xs sm:text-[13px] font-medium text-slate-800 italic leading-relaxed">
                    &ldquo;{tip.examplePhrase}&rdquo;
                  </p>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500 leading-snug">
                      {tip.cueNote}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleTogglePlay(tip)}
                      aria-label={isPlaying ? `Dừng nghe mẫu: ${tip.title}` : `Nghe mẫu phát âm: ${tip.title}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        isPlaying
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : 'bg-slate-100 text-slate-800 hover:bg-indigo-50 hover:text-indigo-700'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>Dừng</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Nghe mẫu</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
