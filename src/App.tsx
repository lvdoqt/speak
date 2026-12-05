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
  GraduationCap,
  Check,
  Lock,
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

const EMPTY_STUDENT_INFO: StudentInfo = {
  name: '',
  studentCode: '',
  className: '',
  grade: '11',
  school: 'Trường THPT',
  teacherName: 'Trần Thị Hằng',
};

const QUICK_CLASS_PRESETS: Record<'10' | '11' | '12', string[]> = {
  '10': ['10A1', '10A2', '10A3', '10A4', '10A5', '10A6'],
  '11': ['11A1', '11A2', '11A3', '11A4', '11A5', '11A6'],
  '12': ['12A1', '12A2', '12A3', '12A4', '12A5', '12A6'],
};

export default function App() {
  // Navigation state
  const [activeView, setActiveView] = useState<AppView>('practice');

  // Firebase Auth & Role state
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isTeacher, setIsTeacher] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Student Profile & Class Selection state (only active after Google sign-in)
  const [studentInfo, setStudentInfo] = useState<StudentInfo>(EMPTY_STUDENT_INFO);
  const [hasSelectedClass, setHasSelectedClass] = useState<boolean>(false);
  const [inlineClassDraft, setInlineClassDraft] = useState<{
    name: string;
    studentCode: string;
    grade: '10' | '11' | '12';
    className: string;
    school: string;
    teacherName: string;
  }>({
    name: '',
    studentCode: '',
    grade: '11',
    className: '',
    school: 'Trường THPT',
    teacherName: 'Trần Thị Hằng',
  });
  const [isSavingInlineClass, setIsSavingInlineClass] = useState<boolean>(false);
  const [inlineClassError, setInlineClassError] = useState<string | null>(null);

  // Cloud submissions (strictly authenticated per student)
  const [cloudSubmissions, setCloudSubmissions] = useState<GradeResult[]>([]);
  const [isLoadingReports, setIsLoadingReports] = useState<boolean>(false);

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

  // Profile modal (only accessible after login)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const createdLocalUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      createdLocalUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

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
        setStudentInfo(EMPTY_STUDENT_INFO);
        setHasSelectedClass(false);
        setCurrentResult(null);
        setInspectingReport(null);
        setIsProfileModalOpen(false);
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

        if (profile && profile.className && profile.className.trim().length > 0) {
          const syncedInfo: StudentInfo = {
            name: profile.fullName || fbUser.displayName || 'Học sinh',
            studentCode: profile.studentCode || '',
            className: profile.className.trim(),
            grade: profile.grade || '11',
            school: profile.school || 'Trường THPT',
            teacherName: profile.teacherName || 'Trần Thị Hằng',
            email: profile.email || fbUser.email || '',
          };
          setStudentInfo(syncedInfo);
          setHasSelectedClass(true);
          setInlineClassDraft({
            name: syncedInfo.name,
            studentCode: syncedInfo.studentCode || '',
            grade: syncedInfo.grade || '11',
            className: syncedInfo.className,
            school: syncedInfo.school,
            teacherName: syncedInfo.teacherName || 'Trần Thị Hằng',
          });
        } else {
          // Signed in for the first time (or class not yet chosen): require explicit class selection
          const starterInfo: StudentInfo = {
            name: profile?.fullName || fbUser.displayName || '',
            studentCode: profile?.studentCode || '',
            className: '',
            grade: profile?.grade || '11',
            school: profile?.school || 'Trường THPT',
            teacherName: profile?.teacherName || 'Trần Thị Hằng',
            email: fbUser.email || '',
          };
          setStudentInfo(starterInfo);
          setHasSelectedClass(false);
          setInlineClassDraft({
            name: starterInfo.name,
            studentCode: starterInfo.studentCode || '',
            grade: starterInfo.grade || '11',
            className: '',
            school: starterInfo.school,
            teacherName: starterInfo.teacherName || 'Trần Thị Hằng',
          });
        }

        await refreshMySubmissions(fbUser.uid);
      } catch (err) {
        console.error('Auth profile initialization error:', err);
      } finally {
        setIsAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const sortedSubmissions = useMemo(() => {
    return [...cloudSubmissions].sort((a, b) =>
      (b.timestamp || '').localeCompare(a.timestamp || '')
    );
  }, [cloudSubmissions]);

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

  // Save student profile & confirm class in Firestore
  const handleSaveStudentInfo = async (info: StudentInfo) => {
    if (!user) return;
    const trimmedName = info.name.trim();
    const trimmedClass = info.className.trim();
    if (!trimmedName || !trimmedClass) {
      throw new Error('Vui lòng nhập đầy đủ Họ tên và Lớp học.');
    }
    const updatedInfo: StudentInfo = {
      ...info,
      name: trimmedName,
      className: trimmedClass,
      studentCode: (info.studentCode || '').trim(),
      school: info.school.trim() || 'Trường THPT',
      teacherName: (info.teacherName || 'Trần Thị Hằng').trim(),
      email: user.email || info.email || '',
    };
    await saveUserProfile(user, updatedInfo, isTeacher);
    setStudentInfo(updatedInfo);
    setHasSelectedClass(true);
    setInlineClassDraft({
      name: updatedInfo.name,
      studentCode: updatedInfo.studentCode || '',
      grade: updatedInfo.grade || '11',
      className: updatedInfo.className,
      school: updatedInfo.school,
      teacherName: updatedInfo.teacherName || 'Trần Thị Hằng',
    });
  };

  const handleConfirmInlineClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineClassError(null);
    if (!user) return;
    if (!inlineClassDraft.name.trim()) {
      setInlineClassError('Vui lòng nhập Họ và tên học sinh.');
      return;
    }
    if (!inlineClassDraft.className.trim()) {
      setInlineClassError('Vui lòng chọn hoặc nhập tên Lớp học (ví dụ: 11A1, 12A2).');
      return;
    }
    setIsSavingInlineClass(true);
    try {
      await handleSaveStudentInfo({
        name: inlineClassDraft.name,
        studentCode: inlineClassDraft.studentCode,
        grade: inlineClassDraft.grade,
        className: inlineClassDraft.className,
        school: inlineClassDraft.school,
        teacherName: inlineClassDraft.teacherName,
        email: user.email || '',
      });
    } catch (err: any) {
      setInlineClassError(err?.message || 'Không thể lưu lớp học. Vui lòng thử lại.');
    } finally {
      setIsSavingInlineClass(false);
    }
  };

  const handleDeletedCloudResult = (id: string) => {
    setCloudSubmissions((prev) => prev.filter((item) => item.id !== id));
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

  // Grade submission handler -> Strictly requires signed-in user + selected class -> Save Report + MP3 to Firestore
  const handleGradeSubmit = async (payload: GradeSubmitPayload) => {
    if (!user) {
      setGradingErrorMessage('Vui lòng đăng nhập Google trước khi chấm điểm và lưu bài nói.');
      return;
    }
    if (!hasSelectedClass || !studentInfo.className.trim()) {
      setGradingErrorMessage('Vui lòng chọn lớp học trước khi chấm điểm bài nói.');
      return;
    }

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

      setTimeout(() => {
        const el = document.getElementById('result-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);

      // Persist both Grading Report and MP3 audio chunks to Firestore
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
            ? `Đã lưu Phiếu chấm & file MP3 của ${studentInfo.name} (Lớp ${studentInfo.className}) lên sổ điểm giáo viên.`
            : `Đã lưu Phiếu chấm của ${studentInfo.name} (Lớp ${studentInfo.className}) lên sổ điểm giáo viên.`
        );
      } catch (cloudErr: any) {
        console.error('Cloud submission sync failed:', cloudErr);
        setGradingErrorMessage(
          cloudErr?.message ||
            'Đã chấm điểm xong nhưng chưa lưu được phiếu chấm và MP3 lên máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.'
        );
      } finally {
        setIsSyncingSubmission(false);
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

  const scrollToClassSelection = () => {
    const el = document.getElementById('class-selection-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (user) {
      setIsProfileModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Global Compact Header */}
      <Header
        studentInfo={studentInfo}
        activeView={activeView}
        onChangeView={handleChangeView}
        onOpenProfile={() => {
          if (user) {
            setIsProfileModalOpen(true);
          } else {
            handleSignIn();
          }
        }}
        reportsCount={sortedSubmissions.length}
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
                  Đăng nhập Google, chọn lớp và ghi âm trực tiếp trên điện thoại hoặc máy tính. Hệ thống chấm theo thang <strong>10.0</strong> và tự động lưu <strong>Phiếu điểm + file .MP3</strong> về sổ điểm lớp.
                </p>
              </div>
            </section>

            {/* Step 0: Authentication & Class Selection Gate */}
            <section id="class-selection-section" className="print:hidden">
              {!user ? (
                <div className="bg-white rounded-2xl border-2 border-indigo-200 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start space-x-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Đăng nhập tài khoản Google để chọn lớp &amp; bắt đầu thi nói
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Học sinh cần đăng nhập Google trước khi <strong>chọn lớp</strong>, bấm{' '}
                        <strong>Bắt đầu ghi âm</strong>, <strong>Chấm điểm</strong> và lưu phiếu chấm kèm file MP3 lên lớp.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={isAuthLoading}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm shadow-indigo-100 transition-colors flex items-center justify-center space-x-2 shrink-0 cursor-pointer"
                  >
                    {isAuthLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    <span>Đăng nhập bằng Google</span>
                  </button>
                </div>
              ) : !hasSelectedClass ? (
                <form
                  onSubmit={handleConfirmInlineClass}
                  className="bg-white rounded-2xl border-2 border-amber-300 p-4 sm:p-6 shadow-xs space-y-4"
                >
                  <div className="flex items-start space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Chọn Lớp &amp; Xác Nhận Thông Tin Học Sinh (Bắt buộc trước khi ghi âm)
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Đã đăng nhập: <strong>{user.email}</strong>. Chọn đúng lớp của bạn để mở khóa nút <strong>Bắt đầu ghi âm</strong> và <strong>Chấm điểm</strong>.
                      </p>
                    </div>
                  </div>

                  {inlineClassError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                      {inlineClassError}
                    </div>
                  )}

                  {/* Quick Grade + Class Selector */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Chọn Khối:
                      </span>
                      {(['10', '11', '12'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() =>
                            setInlineClassDraft((prev) => ({
                              ...prev,
                              grade: g,
                              className: prev.className.startsWith(g) ? prev.className : '',
                            }))
                          }
                          className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            inlineClassDraft.grade === g
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          Khối {g}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Chọn nhanh Lớp:
                      </span>
                      {QUICK_CLASS_PRESETS[inlineClassDraft.grade].map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          onClick={() =>
                            setInlineClassDraft((prev) => ({ ...prev, className: cls }))
                          }
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            inlineClassDraft.className === cls
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {cls}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Họ và tên học sinh *
                      </label>
                      <input
                        type="text"
                        required
                        value={inlineClassDraft.name}
                        onChange={(e) =>
                          setInlineClassDraft((prev) => ({ ...prev, name: e.target.value }))
                        }
                        placeholder="VD: Nguyễn Minh Anh"
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Tên Lớp * (hoặc gõ lớp khác)
                      </label>
                      <input
                        type="text"
                        required
                        value={inlineClassDraft.className}
                        onChange={(e) => {
                          const val = e.target.value;
                          const detectedGrade = val.includes('10')
                            ? '10'
                            : val.includes('12')
                            ? '12'
                            : val.includes('11')
                            ? '11'
                            : inlineClassDraft.grade;
                          setInlineClassDraft((prev) => ({
                            ...prev,
                            className: val,
                            grade: detectedGrade,
                          }));
                        }}
                        placeholder="VD: 11A1, 12 Anh"
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Mã HS / STT
                      </label>
                      <input
                        type="text"
                        value={inlineClassDraft.studentCode}
                        onChange={(e) =>
                          setInlineClassDraft((prev) => ({
                            ...prev,
                            studentCode: e.target.value,
                          }))
                        }
                        placeholder="VD: 05"
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Trường THPT
                      </label>
                      <input
                        type="text"
                        value={inlineClassDraft.school}
                        onChange={(e) =>
                          setInlineClassDraft((prev) => ({ ...prev, school: e.target.value }))
                        }
                        placeholder="VD: THPT Nguyễn Huệ"
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingInlineClass}
                      className="min-h-[46px] w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-xs transition-colors flex items-center justify-center space-x-2 cursor-pointer"
                    >
                      {isSavingInlineClass ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Đang lưu lớp học...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Xác nhận Lớp &amp; Mở khóa Ghi âm</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="bg-white rounded-2xl border border-emerald-200/90 p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                        Đã mở khóa ghi âm &amp; chấm điểm · Tự động lưu Phiếu chấm &amp; MP3 về lớp · GV:{' '}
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
                      <span>Đổi lớp / Hồ sơ</span>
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
                </div>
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
                  {lastGradePayload && user && hasSelectedClass && (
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

            {/* Section 2: Input Methods (Gated behind Login + Class Selection) */}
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
                isAuthenticated={Boolean(user)}
                isClassConfirmed={hasSelectedClass && Boolean(studentInfo.className.trim())}
                onRequestSignIn={handleSignIn}
                onRequestSelectClass={scrollToClassSelection}
                studentInfo={studentInfo}
                topicTitle={selectedTopic.title}
              />
            </section>

            {/* Section 3: Diagnostic Feedback & Official Report */}
            {currentResult && user && (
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
            {!user ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                  <Lock className="w-7 h-7" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Đăng nhập để xem Phiếu chấm &amp; MP3 đã lưu
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Tất cả phiếu đánh giá và bản ghi âm MP3 bài nói được lưu an toàn theo tài khoản Google của học sinh.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="min-h-[46px] inline-flex items-center space-x-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập bằng Google</span>
                </button>
              </div>
            ) : inspectingReport && inspectingReport.source === 'reports' ? (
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
                submissions={sortedSubmissions}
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
                onDeleteLocalResult={() => {}}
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
              {user && sortedSubmissions.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-indigo-600 text-white text-[9px] font-mono font-bold tabular-nums">
                  {sortedSubmissions.length}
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
            onClick={() => {
              if (user) {
                setIsProfileModalOpen(true);
              } else {
                handleSignIn();
              }
            }}
            className="flex flex-col items-center justify-center space-y-0.5 text-[11px] font-bold text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
          >
            {user ? <UserIcon className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
            <span>{user ? 'Lớp & Hồ sơ' : 'Đăng nhập'}</span>
          </button>
        </div>
      </nav>

      {/* Student Profile / Class Modal (Only openable when signed in) */}
      {user && (
        <StudentProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          studentInfo={studentInfo}
          isSignedIn={Boolean(user)}
          onSave={handleSaveStudentInfo}
        />
      )}
    </div>
  );
}
