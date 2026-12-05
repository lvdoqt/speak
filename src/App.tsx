import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  RefreshCw,
  Mic,
  FileText,
  Users,
  User as UserIcon,
  LogIn,
  Cloud,
  CheckCircle2,
  Edit3,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  checkIsTeacher,
  getUserProfile,
  saveUserProfile,
  listMySubmissions,
  saveSubmissionWithMp3,
} from './services/firestoreService';
import { Header, AppView } from './components/Header';
import { SpeakingTipsSection } from './components/SpeakingTipsSection';
import { TopicSelector } from './components/TopicSelector';
import { InputTabs, GradeSubmitPayload } from './components/InputTabs';
import { GradingReport } from './components/GradingReport';
import { StudentProfileModal } from './components/StudentProfileModal';
import { SavedReportsView } from './components/SavedReportsView';
import { TeacherDashboard } from './components/TeacherDashboard';
import { Topic, StudentInfo, GradeResult } from './types';
import { CURRICULUM_TOPICS } from './data/topics';

const DEFAULT_STUDENT_INFO: StudentInfo = {
  name: 'Học sinh THPT',
  studentCode: '',
  className: '11A1',
  grade: '11',
  school: 'Trường THPT',
  teacherName: 'Trần Thị Hằng',
};

export default function App() {
  // Navigation state
  const [activeView, setActiveView] = useState<AppView>('practice');

  // Firebase Auth & Role state
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isTeacher, setIsTeacher] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Student Profile state
  const [studentInfo, setStudentInfo] = useState<StudentInfo>(() => {
    const saved = localStorage.getItem('vspeak_student_info');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_STUDENT_INFO,
          ...parsed,
          teacherName: parsed.teacherName || 'Trần Thị Hằng',
        };
      } catch {}
    }
    return DEFAULT_STUDENT_INFO;
  });

  // Cloud + Local submissions
  const [cloudSubmissions, setCloudSubmissions] = useState<GradeResult[]>([]);
  const [isLoadingReports, setIsLoadingReports] = useState<boolean>(false);
  const [localHistory, setLocalHistory] = useState<GradeResult[]>(() => {
    const saved = localStorage.getItem('vspeak_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  // Selected Topic state
  const [selectedTopic, setSelectedTopic] = useState<Topic>(CURRICULUM_TOPICS[0]);
  const [isCustomTopic, setIsCustomTopic] = useState<boolean>(false);
  const [customTopicData, setCustomTopicData] = useState<Topic>({
    id: 'custom-topic',
    grade: 'custom',
    title: 'My Favorite School Activity and Extracurricular Projects',
    vietnameseTitle: 'Hoạt động trường học và dự án ngoại khóa em yêu thích',
    unit: 'Đề tự do',
    textbook: 'Tất cả bộ sách',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi:
      'Thuyết trình về một hoạt động ngoại khóa, câu lạc bộ hoặc dự án cộng đồng tại trường THPT.',
    cues: [
      'What school activity or club project are you most passionate about?',
      'What specific role or responsibilities do you take on during this activity?',
      'How has participating helped you develop teamwork, confidence, and language skills?',
      'Why should high school students actively join extracurricular clubs?',
    ],
    keyVocabSuggestions: [
      { word: 'extracurricular activities', meaningVi: 'hoạt động ngoại khóa' },
      { word: 'leadership skills', meaningVi: 'kỹ năng lãnh đạo' },
      { word: 'team collaboration', meaningVi: 'hợp tác nhóm' },
      { word: 'time management', meaningVi: 'quản lý thời gian' },
    ],
  });

  // Grading Results & Cloud Save state
  const [currentResult, setCurrentResult] = useState<GradeResult | null>(null);
  const [isGrading, setIsGrading] = useState<boolean>(false);
  const [isSyncingSubmission, setIsSyncingSubmission] = useState<boolean>(false);
  const [syncSuccessBanner, setSyncSuccessBanner] = useState<string | null>(null);
  const [gradingErrorMessage, setGradingErrorMessage] = useState<string | null>(null);
  const [lastGradePayload, setLastGradePayload] = useState<GradeSubmitPayload | null>(null);

  // Inspecting a saved report from Reports or Teacher Dashboard
  const [inspectingReport, setInspectingReport] = useState<{
    result: GradeResult;
    audioUrl?: string;
    source: 'reports' | 'teacher';
  } | null>(null);

  // Profile modal
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const createdLocalUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      createdLocalUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Load user's cloud submissions
  const refreshMySubmissions = async (uid: string) => {
    setIsLoadingReports(true);
    try {
      const items = await listMySubmissions(uid);
      setCloudSubmissions(items);
    } catch (err) {
      console.error('Failed to load cloud submissions:', err);
    } finally {
      setIsLoadingReports(false);
    }
  };

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setIsTeacher(false);
        setCloudSubmissions([]);
        setActiveView((prev) => (prev === 'teacher' ? 'practice' : prev));
        setIsAuthLoading(false);
        return;
      }

      try {
        const [teacherFlag, profile] = await Promise.all([
          checkIsTeacher(fbUser),
          getUserProfile(fbUser.uid),
        ]);
        setIsTeacher(teacherFlag);

        if (profile) {
          const syncedInfo: StudentInfo = {
            name: profile.fullName || fbUser.displayName || 'Học sinh',
            studentCode: profile.studentCode || '',
            className: profile.className || '11A1',
            grade: profile.grade || '11',
            school: profile.school || 'Trường THPT',
            teacherName: profile.teacherName || 'Trần Thị Hằng',
            email: profile.email || fbUser.email || '',
          };
          setStudentInfo(syncedInfo);
          localStorage.setItem('vspeak_student_info', JSON.stringify(syncedInfo));
        } else {
          // Initialize profile from Google account + local defaults
          const initialInfo: StudentInfo = {
            ...studentInfo,
            name:
              studentInfo.name && studentInfo.name !== DEFAULT_STUDENT_INFO.name
                ? studentInfo.name
                : fbUser.displayName || 'Học sinh THPT',
            email: fbUser.email || '',
          };
          setStudentInfo(initialInfo);
          localStorage.setItem('vspeak_student_info', JSON.stringify(initialInfo));
          await saveUserProfile(fbUser, initialInfo, teacherFlag);
        }

        await refreshMySubmissions(fbUser.uid);
      } catch (err) {
        console.error('Auth profile initialization error:', err);
      } finally {
        setIsAuthLoading(false);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Merge cloud and local submissions (deduped, sorted newest first)
  const mergedSubmissions = useMemo(() => {
    const map = new Map<string, GradeResult>();
    cloudSubmissions.forEach((item, idx) => {
      const key = item.id || `cloud-${idx}`;
      map.set(key, { ...item, id: key });
    });
    localHistory.forEach((item, idx) => {
      const key = item.id || `local-${idx}`;
      if (!map.has(key)) {
        map.set(key, { ...item, id: key });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      (b.timestamp || '').localeCompare(a.timestamp || '')
    );
  }, [cloudSubmissions, localHistory]);

  const handleSignIn = async () => {
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      console.error('Google Sign-In error:', err);
      setAuthNotice('Không thể đăng nhập Google. Vui lòng cho phép cửa sổ bật lên và thử lại.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setInspectingReport(null);
      setActiveView('practice');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  // Save student profile locally + Firestore when logged in
  const handleSaveStudentInfo = async (info: StudentInfo) => {
    const updatedInfo: StudentInfo = {
      ...info,
      email: user?.email || info.email || '',
    };
    setStudentInfo(updatedInfo);
    localStorage.setItem('vspeak_student_info', JSON.stringify(updatedInfo));
    if (user) {
      await saveUserProfile(user, updatedInfo, isTeacher);
    }
  };

  const saveToLocalHistory = (result: GradeResult) => {
    // Strip ephemeral blob URL before serializing into localStorage
    const { localAudioUrl: _omit, ...serializable } = result;
    const updated = [serializable, ...localHistory.filter((i) => i.id !== result.id)].slice(0, 40);
    setLocalHistory(updated);
    try {
      localStorage.setItem('vspeak_history', JSON.stringify(updated));
    } catch {}
  };

  const handleDeleteLocalResult = (id: string) => {
    const updated = localHistory.filter((item) => item.id !== id);
    setLocalHistory(updated);
    try {
      localStorage.setItem('vspeak_history', JSON.stringify(updated));
    } catch {}
  };

  const handleDeletedCloudResult = (id: string) => {
    setCloudSubmissions((prev) => prev.filter((item) => item.id !== id));
    handleDeleteLocalResult(id);
  };

  const cleanErrorMessage = (msg: unknown): string => {
    const str = String(msg || '');
    if (
      str.includes('503') ||
      str.includes('high demand') ||
      str.includes('UNAVAILABLE') ||
      str.includes('Spikes in demand') ||
      str.includes('temporarily unavailable')
    ) {
      return 'Máy chủ AI đang có lượng truy cập cao (Mã 503). Vui lòng bấm "Thử lại ngay" sau vài giây.';
    }
    if (str.includes('429') || str.includes('RESOURCE_EXHAUSTED')) {
      return 'Hệ thống đang tạm chạm giới hạn lượt chấm AI (Mã 429). Vui lòng đợi vài giây và bấm "Thử lại ngay".';
    }
    try {
      const jsonMatch = str.match(/\{[\s\S]*"error"[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed?.error?.message) {
          return cleanErrorMessage(parsed.error.message);
        }
      }
    } catch {}
    return str;
  };

  // Grade submission handler -> Gemini API -> Auto-save Report + MP3 to Firestore
  const handleGradeSubmit = async (payload: GradeSubmitPayload) => {
    setIsGrading(true);
    setGradingErrorMessage(null);
    setSyncSuccessBanner(null);
    setLastGradePayload(payload);

    try {
      const response = await fetch('/api/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: selectedTopic,
          media: payload.media,
          isVideo: payload.isVideo,
          transcriptText: payload.transcriptText,
          studentInfo,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Lỗi máy chủ (${response.status})`);
      }

      const evalData = await response.json();

      let localMp3Url: string | undefined;
      if (payload.mp3Data?.blob) {
        localMp3Url = URL.createObjectURL(payload.mp3Data.blob);
        createdLocalUrlsRef.current.push(localMp3Url);
      }

      const baseResult: GradeResult = {
        ...evalData,
        id: `grade-${Date.now()}`,
        timestamp: new Date().toISOString(),
        topicId: selectedTopic.id,
        topicTitle: selectedTopic.title,
        topicGrade: selectedTopic.grade === 'custom' ? 'Tự do' : selectedTopic.grade,
        studentInfo,
        mediaType: payload.mediaType,
        driveUrl: payload.driveUrl,
        videoFileName: payload.videoFileName,
        hasAudio: Boolean(payload.mp3Data),
        audioMimeType: payload.mp3Data ? 'audio/mpeg' : undefined,
        audioSizeBytes: payload.mp3Data?.sizeBytes || 0,
        audioDurationSec: payload.mp3Data?.durationSec || 0,
        localAudioUrl: localMp3Url,
        savedToCloud: false,
      };

      setCurrentResult(baseResult);
      setIsGrading(false);

      // Scroll smoothly to report
      setTimeout(() => {
        const el = document.getElementById('result-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);

      // Persist to Firebase Firestore (Report + MP3 audio chunks) if logged in
      if (user) {
        setIsSyncingSubmission(true);
        try {
          const savedCloud = await saveSubmissionWithMp3({
            user,
            studentInfo,
            topic: selectedTopic,
            result: baseResult,
            mp3Data: payload.mp3Data || null,
          });
          const mergedCloudResult: GradeResult = {
            ...savedCloud,
            localAudioUrl: localMp3Url,
          };
          setCurrentResult(mergedCloudResult);
          setCloudSubmissions((prev) => [
            mergedCloudResult,
            ...prev.filter((i) => i.id !== mergedCloudResult.id),
          ]);
          setSyncSuccessBanner(
            savedCloud.hasAudio
              ? 'Đã tự động lưu Phiếu chấm & tệp âm thanh MP3 lên hệ thống sổ điểm lớp học.'
              : 'Đã tự động lưu Phiếu chấm lên hệ thống sổ điểm lớp học.'
          );
        } catch (cloudErr) {
          console.error('Cloud submission sync failed:', cloudErr);
          saveToLocalHistory(baseResult);
          setSyncSuccessBanner(
            'Phiếu chấm đã được lưu tạm trên thiết bị (chưa đồng bộ được lên máy chủ).'
          );
        } finally {
          setIsSyncingSubmission(false);
        }
      } else {
        saveToLocalHistory(baseResult);
      }
    } catch (err: any) {
      console.error('Error during grading:', err);
      setGradingErrorMessage(
        err?.message || 'Có lỗi xảy ra trong quá trình chấm điểm với AI. Vui lòng thử lại.'
      );
      setIsGrading(false);
    }
  };

  const handleChangeView = (view: AppView) => {
    setInspectingReport(null);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Global Compact Header */}
      <Header
        studentInfo={studentInfo}
        activeView={activeView}
        onChangeView={handleChangeView}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        reportsCount={mergedSubmissions.length}
        user={user}
        isTeacher={isTeacher}
        isAuthLoading={isAuthLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {/* Main Content Area (Bottom padded for mobile bottom navigation bar) */}
      <main className="grow max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-24 md:pb-10 space-y-6 sm:space-y-8">
        {authNotice && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs sm:text-sm text-amber-900 flex items-center justify-between gap-2 print:hidden">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-xs font-bold text-amber-800 px-2 py-1 hover:bg-amber-100 rounded-lg cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {/* ================= VIEW 1: PRACTICE & GRADING ================= */}
        {activeView === 'practice' && (
          <>
            {/* Compact Hero Banner (Hidden during print) */}
            <section className="bg-linear-to-r from-indigo-900 via-indigo-950 to-slate-900 rounded-2xl sm:rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden shadow-lg shadow-indigo-950/15 print:hidden">
              <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
              <div className="relative z-10 max-w-3xl space-y-2.5">
                <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Chương trình GDPT 2018 · Chuẩn đầu ra CEFR B1 / VSTEP Bậc 3
                </div>

                <h1 className="text-xl sm:text-3xl font-black tracking-tight text-white font-display leading-snug">
                  Luyện Nói &amp; Chấm Điểm Tiếng Anh THPT Lớp 10 - 11 - 12
                </h1>

                <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
                  Ghi âm trực tiếp trên điện thoại hoặc máy tính, tự động lưu file <strong>.MP3</strong> &amp; phiếu chấm thang <strong>10.0</strong> (Phát âm 3.0 · Ngữ pháp 2.5 · Từ vựng 2.5 · Mạch lạc 2.0) để nộp giáo viên.
                </p>
              </div>
            </section>

            {/* Student Account / Cloud Submission Strip */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
              {user ? (
                <>
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0">
                      <Cloud className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {studentInfo.name}
                        {studentInfo.studentCode ? ` (${studentInfo.studentCode})` : ''} · Lớp{' '}
                        {studentInfo.className}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                        Bài nói chấm xong sẽ tự động lưu Phiếu chấm &amp; file MP3 về lớp · GV:{' '}
                        {studentInfo.teacherName}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsProfileModalOpen(true)}
                      className="min-h-[40px] flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Đổi thông tin HS</span>
                    </button>
                    {isTeacher && (
                      <button
                        type="button"
                        onClick={() => handleChangeView('teacher')}
                        className="min-h-[40px] flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Mở Bảng Điểm GV</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/80 flex items-center justify-center shrink-0">
                      <LogIn className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900">
                        Đăng nhập Google để nộp điểm &amp; lưu MP3 lên sổ điểm lớp
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500">
                        Học sinh có thể dùng thử ngay hoặc đăng nhập 1 chạm để giáo viên lấy điểm và nghe lại bài nói.
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center justify-center space-x-1.5 shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Đăng nhập Google</span>
                  </button>
                </>
              )}
            </section>

            {/* Quick Speaking Tips Section (CEFR B1 Pronunciation & Confidence) */}
            <SpeakingTipsSection />

            {/* Global Grading Error Alert */}
            {gradingErrorMessage && (
              <div className="p-4 sm:p-5 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-rose-800 text-sm animate-in fade-in shadow-xs print:hidden">
                <div className="flex items-start space-x-3 grow">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold text-rose-900">Thông báo từ hệ thống AI:</div>
                    <div className="text-rose-700 leading-relaxed">
                      {cleanErrorMessage(gradingErrorMessage)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                  {lastGradePayload && (
                    <button
                      type="button"
                      onClick={() => handleGradeSubmit(lastGradePayload)}
                      disabled={isGrading}
                      className="min-h-[40px] px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 text-white rounded-xl font-bold text-xs shadow-xs transition-colors flex items-center space-x-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isGrading ? 'animate-spin' : ''}`} />
                      <span>{isGrading ? 'Đang chấm lại...' : 'Thử lại ngay'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setGradingErrorMessage(null)}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-900 hover:bg-rose-100/60 rounded-xl transition-colors cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}

            {/* Section 1: Topic Selection & 1-Minute Prep Countdown */}
            <section className="print:hidden space-y-3">
              <div className="flex items-center space-x-2 text-slate-800 font-extrabold text-sm sm:text-lg">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-mono shrink-0">
                  1
                </span>
                <span>Chọn Chủ Đề Nói &amp; Gợi Ý Ý Tưởng (Topics &amp; Cues)</span>
              </div>

              <TopicSelector
                selectedTopic={selectedTopic}
                onSelectTopic={(t) => setSelectedTopic(t)}
                isCustomTopic={isCustomTopic}
                setIsCustomTopic={setIsCustomTopic}
                customTopicData={customTopicData}
                setCustomTopicData={setCustomTopicData}
              />
            </section>

            {/* Section 2: Input Methods (Mic / Video Upload / Google Drive) */}
            <section className="print:hidden space-y-3">
              <div className="flex items-center space-x-2 text-slate-800 font-extrabold text-sm sm:text-lg">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center font-mono shrink-0">
                  2
                </span>
                <span>Ghi Âm MP3, Tải File Hoặc Dán Link Google Drive</span>
              </div>

              <InputTabs
                onGradeSubmit={handleGradeSubmit}
                isGrading={isGrading}
                studentInfo={studentInfo}
                topicTitle={selectedTopic.title}
              />
            </section>

            {/* Section 3: Diagnostic Feedback & Official Report */}
            {currentResult && (
              <section id="result-section" className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <div className="flex items-center space-x-2 text-slate-800 font-extrabold text-sm sm:text-lg">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center font-mono shrink-0">
                      3
                    </span>
                    <span>Phiếu Chấm Điểm &amp; File MP3 Bài Nói</span>
                  </div>

                  {isSyncingSubmission ? (
                    <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang lưu phiếu chấm &amp; MP3 lên lớp...</span>
                    </span>
                  ) : syncSuccessBanner ? (
                    <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{syncSuccessBanner}</span>
                    </span>
                  ) : !user ? (
                    <button
                      type="button"
                      onClick={handleSignIn}
                      className="inline-flex items-center space-x-1.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Chưa đăng nhập · Bấm để nộp bài cho giáo viên từ lần sau</span>
                    </button>
                  ) : null}
                </div>

                <GradingReport
                  result={currentResult}
                  studentInfo={studentInfo}
                  initialAudioUrl={currentResult.localAudioUrl}
                  onPracticeAgain={() => {
                    window.scrollTo({ top: 320, behavior: 'smooth' });
                  }}
                />
              </section>
            )}
          </>
        )}

        {/* ================= VIEW 2: SAVED REPORTS & MP3 LIBRARY ================= */}
        {activeView === 'reports' && (
          <>
            {inspectingReport && inspectingReport.source === 'reports' ? (
              <GradingReport
                result={inspectingReport.result}
                studentInfo={inspectingReport.result.studentInfo || studentInfo}
                initialAudioUrl={inspectingReport.audioUrl || inspectingReport.result.localAudioUrl}
                onBack={() => setInspectingReport(null)}
                backLabel="Quay lại Phiếu chấm"
                onPracticeAgain={() => handleChangeView('practice')}
              />
            ) : (
              <SavedReportsView
                submissions={mergedSubmissions}
                isSignedIn={Boolean(user)}
                isLoading={isLoadingReports}
                onRefresh={() => {
                  if (user) refreshMySubmissions(user.uid);
                }}
                onSignIn={handleSignIn}
                onSelectResult={(res, audioUrl) => {
                  setInspectingReport({ result: res, audioUrl, source: 'reports' });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onDeleteLocalResult={handleDeleteLocalResult}
                onDeletedCloudResult={handleDeletedCloudResult}
              />
            )}
          </>
        )}

        {/* ================= VIEW 3: TEACHER STUDENT & GRADEBOOK PORTAL ================= */}
        {activeView === 'teacher' && user && isTeacher && (
          <>
            {inspectingReport && inspectingReport.source === 'teacher' ? (
              <GradingReport
                result={inspectingReport.result}
                studentInfo={inspectingReport.result.studentInfo || studentInfo}
                initialAudioUrl={inspectingReport.audioUrl}
                onBack={() => setInspectingReport(null)}
                backLabel="Quay lại Bảng điểm GV"
                onPracticeAgain={() => handleChangeView('practice')}
              />
            ) : (
              <TeacherDashboard
                teacherUid={user.uid}
                teacherSchool={studentInfo.school}
                onViewReport={(res, audioUrl) => {
                  setInspectingReport({ result: res, audioUrl, source: 'teacher' });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Desktop Footer (Hidden on mobile where bottom tab bar lives, and hidden in print) */}
      <footer className="hidden md:block bg-white border-t border-slate-200 py-5 print:hidden text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-800">V-Speak AI</span>
            <span>·</span>
            <span>Chương trình GDPT 2018 &amp; Chuẩn CEFR B1 / VSTEP Bậc 3</span>
          </div>
          <span>Dành cho học sinh &amp; giáo viên THPT Lớp 10 - 11 - 12</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (Thumb-zone, 64px height, >=44px targets) */}
      <nav
        aria-label="Điều hướng điện thoại"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg shadow-slate-900/5 print:hidden"
      >
        <div
          className={`grid ${
            isTeacher ? 'grid-cols-4' : 'grid-cols-3'
          } h-16 max-w-lg mx-auto px-1`}
        >
          <button
            type="button"
            onClick={() => handleChangeView('practice')}
            className={`flex flex-col items-center justify-center space-y-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
              activeView === 'practice' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <Mic className="w-5 h-5" />
            <span>Luyện nói</span>
          </button>

          <button
            type="button"
            onClick={() => handleChangeView('reports')}
            className={`relative flex flex-col items-center justify-center space-y-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
              activeView === 'reports' ? 'text-indigo-600' : 'text-slate-500'
            }`}
          >
            <div className="relative">
              <FileText className="w-5 h-5" />
              {mergedSubmissions.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-indigo-600 text-white text-[9px] font-mono font-bold tabular-nums">
                  {mergedSubmissions.length}
                </span>
              )}
            </div>
            <span>Phiếu chấm</span>
          </button>

          {isTeacher && (
            <button
              type="button"
              onClick={() => handleChangeView('teacher')}
              className={`flex flex-col items-center justify-center space-y-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                activeView === 'teacher' ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Users className="w-5 h-5" />
              <span>Quản lý GV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsProfileModalOpen(true)}
            className="flex flex-col items-center justify-center space-y-0.5 text-[11px] font-bold text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
          >
            <UserIcon className="w-5 h-5" />
            <span>Hồ sơ</span>
          </button>
        </div>
      </nav>

      {/* Student Profile Modal */}
      <StudentProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        studentInfo={studentInfo}
        isSignedIn={Boolean(user)}
        onSave={handleSaveStudentInfo}
      />
    </div>
  );
}
