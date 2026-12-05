import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Users,
  FileSpreadsheet,
  Search,
  RefreshCw,
  Download,
  Volume2,
  Eye,
  CheckCircle2,
  Trash2,
  UserPlus,
  ListPlus,
  Loader2,
  X,
  Check,
  MessageSquare,
  FileAudio,
  AlertCircle,
} from 'lucide-react';
import { GradeResult, RosterStudent, UserProfile } from '../types';
import {
  createRosterStudent,
  deleteRosterStudent,
  deleteSubmissionWithAudio,
  listAllSubmissions,
  listRosterStudents,
  listStudentUsers,
  loadSubmissionMp3Blob,
  reviewSubmissionByTeacher,
} from '../services/firestoreService';
import {
  buildMp3Filename,
  downloadBlobFile,
  exportGradebookCsv,
  exportStudentSummaryCsv,
  StudentSummaryRow,
} from '../utils/mp3Encoder';

interface TeacherDashboardProps {
  teacherUid: string;
  teacherSchool: string;
  onViewReport: (result: GradeResult, audioUrl?: string) => void;
}

function normalizeName(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  teacherUid,
  teacherSchool,
  onViewReport,
}) => {
  const [subTab, setSubTab] = useState<'gradebook' | 'students'>('gradebook');
  const [submissions, setSubmissions] = useState<GradeResult[]>([]);
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([]);
  const [rosterStudents, setRosterStudents] = useState<RosterStudent[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'graded' | 'reviewed'>('all');
  const [studentSubmitFilter, setStudentSubmitFilter] = useState<'all' | 'submitted' | 'missing'>('all');

  // MP3 audio cache & playback state
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [audioBlobs, setAudioBlobs] = useState<Record<string, Blob>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [openPlayerId, setOpenPlayerId] = useState<string | null>(null);
  const audioUrlsRef = useRef<Record<string, string>>({});

  // Teacher review inline editor
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewScore, setReviewScore] = useState<string>('');
  const [reviewNote, setReviewNote] = useState<string>('');
  const [isSavingReview, setIsSavingReview] = useState<boolean>(false);

  // Delete confirmation state (inline, no window.confirm)
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);
  const [confirmDeleteRosterId, setConfirmDeleteRosterId] = useState<string | null>(null);

  // Add student / bulk import modal state
  const [showAddForm, setShowAddForm] = useState<'none' | 'single' | 'bulk'>('none');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentCode, setNewStudentCode] = useState('');
  const [newStudentClass, setNewStudentClass] = useState('11A1');
  const [newStudentGrade, setNewStudentGrade] = useState<'10' | '11' | '12'>('11');
  const [bulkText, setBulkText] = useState('');
  const [isAddingStudent, setIsAddingStudent] = useState(false);

  const loadAllData = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [subs, users, roster] = await Promise.all([
        listAllSubmissions(),
        listStudentUsers(),
        listRosterStudents(),
      ]);
      setSubmissions(subs);
      setUserProfiles(users);
      setRosterStudents(roster);
    } catch (err: any) {
      console.error('Teacher dashboard load error:', err);
      setErrorMsg('Không thể tải dữ liệu lớp học từ Firebase. Vui lòng thử làm mới.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
    return () => {
      Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // All distinct class names across submissions, users, and roster
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    submissions.forEach((s) => s.studentInfo?.className && set.add(s.studentInfo.className.trim()));
    userProfiles.forEach((u) => u.className && set.add(u.className.trim()));
    rosterStudents.forEach((r) => r.className && set.add(r.className.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [submissions, userProfiles, rosterStudents]);

  // Filtered submissions
  const filteredSubmissions = useMemo(() => {
    const q = normalizeName(searchQuery);
    return submissions.filter((sub) => {
      if (classFilter !== 'all' && (sub.studentInfo?.className || '').trim() !== classFilter) return false;
      if (gradeFilter !== 'all' && String(sub.topicGrade) !== gradeFilter) return false;
      if (statusFilter !== 'all' && (sub.status || 'graded') !== statusFilter) return false;
      if (!q) return true;
      const haystack = normalizeName(
        `${sub.studentInfo?.name || ''} ${sub.studentInfo?.studentCode || ''} ${sub.studentInfo?.className || ''} ${sub.topicTitle}`
      );
      return haystack.includes(q);
    });
  }, [submissions, searchQuery, classFilter, gradeFilter, statusFilter]);

  // Unified Student Directory merging Teacher Roster + Registered Student Accounts + Submission-only entries
  interface UnifiedStudent {
    key: string;
    rosterId?: string;
    uid?: string;
    fullName: string;
    studentCode: string;
    className: string;
    grade: string;
    school: string;
    source: 'roster' | 'account' | 'both';
    submissions: GradeResult[];
    highestScore: number | null;
    latestScore: number | null;
  }

  const unifiedStudents = useMemo<UnifiedStudent[]>(() => {
    const map = new Map<string, UnifiedStudent>();

    const makeKey = (code: string, name: string, cls: string) => {
      if (code.trim()) return `code:${code.trim().toLowerCase()}`;
      return `name:${normalizeName(name)}|${normalizeName(cls)}`;
    };

    // 1. Add teacher roster students
    for (const r of rosterStudents) {
      const key = makeKey(r.studentCode, r.fullName, r.className);
      map.set(key, {
        key,
        rosterId: r.id,
        fullName: r.fullName,
        studentCode: r.studentCode,
        className: r.className,
        grade: r.grade,
        school: r.school,
        source: 'roster',
        submissions: [],
        highestScore: null,
        latestScore: null,
      });
    }

    // 2. Merge registered student accounts (exclude pure teacher accounts with no submissions)
    for (const u of userProfiles) {
      if (u.role === 'teacher') continue;
      const key = makeKey(u.studentCode, u.fullName, u.className);
      const existing = map.get(key);
      if (existing) {
        existing.uid = u.uid;
        existing.source = 'both';
        if (!existing.studentCode && u.studentCode) existing.studentCode = u.studentCode;
      } else {
        map.set(key, {
          key,
          uid: u.uid,
          fullName: u.fullName,
          studentCode: u.studentCode,
          className: u.className,
          grade: u.grade,
          school: u.school,
          source: 'account',
          submissions: [],
          highestScore: null,
          latestScore: null,
        });
      }
    }

    // 3. Attach submissions
    for (const sub of submissions) {
      const sName = sub.studentInfo?.name || 'Học sinh';
      const sClass = sub.studentInfo?.className || '';
      const sCode = sub.studentInfo?.studentCode || '';

      let target: UnifiedStudent | undefined;
      if (sub.studentUid) {
        target = Array.from(map.values()).find((st) => st.uid === sub.studentUid);
      }
      if (!target) {
        target = map.get(makeKey(sCode, sName, sClass));
      }
      if (!target) {
        const key = makeKey(sCode, sName, sClass);
        target = {
          key,
          uid: sub.studentUid,
          fullName: sName,
          studentCode: sCode,
          className: sClass || 'Chưa phân lớp',
          grade: String(sub.studentInfo?.grade || sub.topicGrade || '11'),
          school: sub.studentInfo?.school || '',
          source: 'account',
          submissions: [],
          highestScore: null,
          latestScore: null,
        };
        map.set(key, target);
      }
      target.submissions.push(sub);
    }

    // 4. Compute stats per student
    const list = Array.from(map.values()).map((st) => {
      const sorted = [...st.submissions].sort(
        (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
      );
      const highestScore =
        sorted.length > 0 ? Math.max(...sorted.map((s) => s.overallScore)) : null;
      const latestScore = sorted.length > 0 ? sorted[0].overallScore : null;
      return { ...st, submissions: sorted, highestScore, latestScore };
    });

    return list.sort(
      (a, b) =>
        a.className.localeCompare(b.className) || a.fullName.localeCompare(b.fullName)
    );
  }, [rosterStudents, userProfiles, submissions]);

  const filteredStudents = useMemo(() => {
    const q = normalizeName(searchQuery);
    return unifiedStudents.filter((st) => {
      if (classFilter !== 'all' && st.className.trim() !== classFilter) return false;
      if (gradeFilter !== 'all' && st.grade !== gradeFilter) return false;
      if (studentSubmitFilter === 'submitted' && st.submissions.length === 0) return false;
      if (studentSubmitFilter === 'missing' && st.submissions.length > 0) return false;
      if (!q) return true;
      return normalizeName(`${st.fullName} ${st.studentCode} ${st.className}`).includes(q);
    });
  }, [unifiedStudents, searchQuery, classFilter, gradeFilter, studentSubmitFilter]);

  // KPI Metrics
  const kpis = useMemo(() => {
    const totalSubs = filteredSubmissions.length;
    const avgScore =
      totalSubs > 0
        ? filteredSubmissions.reduce((acc, s) => acc + s.overallScore, 0) / totalSubs
        : 0;
    const passCount = filteredSubmissions.filter((s) => s.overallScore >= 6.5).length;
    const passRate = totalSubs > 0 ? Math.round((passCount / totalSubs) * 100) : 0;
    const submittedStudents = filteredStudents.filter((s) => s.submissions.length > 0).length;
    return {
      totalSubs,
      avgScore,
      passRate,
      submittedStudents,
      totalStudents: filteredStudents.length,
    };
  }, [filteredSubmissions, filteredStudents]);

  // Load MP3 on demand from Firestore audioChunks
  const ensureAudioLoaded = async (subId: string): Promise<{ blob: Blob; url: string } | null> => {
    if (audioUrls[subId] && audioBlobs[subId]) {
      return { blob: audioBlobs[subId], url: audioUrls[subId] };
    }
    setLoadingAudioId(subId);
    try {
      const blob = await loadSubmissionMp3Blob(subId);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      audioUrlsRef.current[subId] = url;
      setAudioBlobs((prev) => ({ ...prev, [subId]: blob }));
      setAudioUrls((prev) => ({ ...prev, [subId]: url }));
      return { blob, url };
    } catch (err) {
      console.error('Load MP3 error:', err);
      setErrorMsg('Không thể tải file MP3 của bài nói này.');
      return null;
    } finally {
      setLoadingAudioId(null);
    }
  };

  const handleTogglePlayMp3 = async (sub: GradeResult) => {
    if (!sub.id) return;
    if (openPlayerId === sub.id) {
      setOpenPlayerId(null);
      return;
    }
    const loaded = await ensureAudioLoaded(sub.id);
    if (loaded) {
      setOpenPlayerId(sub.id);
    }
  };

  const handleDownloadMp3 = async (sub: GradeResult) => {
    if (!sub.id) return;
    const loaded = await ensureAudioLoaded(sub.id);
    if (!loaded) return;
    const filename = buildMp3Filename(
      sub.studentInfo?.name || 'HocSinh',
      sub.studentInfo?.className || 'THPT',
      sub.topicTitle,
      sub.timestamp
    );
    downloadBlobFile(loaded.blob, filename);
  };

  const handleOpenReport = async (sub: GradeResult) => {
    let url = sub.id ? audioUrls[sub.id] : undefined;
    if (!url && sub.id && sub.hasAudio) {
      const loaded = await ensureAudioLoaded(sub.id);
      url = loaded?.url;
    }
    onViewReport(sub, url);
  };

  const handleStartReview = (sub: GradeResult) => {
    if (!sub.id) return;
    setReviewingId(sub.id);
    setReviewScore(sub.overallScore.toFixed(1));
    setReviewNote(sub.teacherNote || '');
  };

  const handleSaveReview = async (subId: string) => {
    setIsSavingReview(true);
    try {
      const numericScore = Math.max(0, Math.min(10, parseFloat(reviewScore) || 0));
      await reviewSubmissionByTeacher(subId, {
        status: 'reviewed',
        teacherNote: reviewNote,
        overallScore: numericScore,
      });
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === subId
            ? { ...s, status: 'reviewed', teacherNote: reviewNote, overallScore: numericScore }
            : s
        )
      );
      setReviewingId(null);
    } catch (err) {
      console.error('Review save error:', err);
      setErrorMsg('Không thể lưu nhận xét giáo viên. Vui lòng thử lại.');
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleDeleteSubmission = async (subId: string) => {
    try {
      await deleteSubmissionWithAudio(subId);
      setSubmissions((prev) => prev.filter((s) => s.id !== subId));
      setConfirmDeleteSubId(null);
    } catch (err) {
      console.error('Delete submission error:', err);
      setErrorMsg('Không thể xóa bài nộp. Vui lòng thử lại.');
    }
  };

  const handleAddSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentClass.trim()) return;
    setIsAddingStudent(true);
    try {
      const created = await createRosterStudent(teacherUid, {
        fullName: newStudentName.trim(),
        studentCode: newStudentCode.trim(),
        className: newStudentClass.trim(),
        grade: newStudentGrade,
        school: teacherSchool || 'THPT',
      });
      setRosterStudents((prev) => [...prev, created]);
      setNewStudentName('');
      setNewStudentCode('');
      setShowAddForm('none');
    } catch (err) {
      console.error('Add student error:', err);
      setErrorMsg('Không thể thêm học sinh. Vui lòng thử lại.');
    } finally {
      setIsAddingStudent(false);
    }
  };

  const handleBulkAddStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 60);
    if (lines.length === 0 || !newStudentClass.trim()) return;

    setIsAddingStudent(true);
    try {
      const createdList: RosterStudent[] = [];
      for (const line of lines) {
        // Supports "HS01 - Nguyễn Văn A" or "HS01, Nguyễn Văn A" or "Nguyễn Văn A"
        const parts = line.split(/\s*[-,|]\s*/);
        let code = '';
        let name = line;
        if (parts.length >= 2 && parts[0].length <= 16) {
          code = parts[0].trim();
          name = parts.slice(1).join(' ').trim();
        }
        if (!name) continue;
        const created = await createRosterStudent(teacherUid, {
          fullName: name,
          studentCode: code,
          className: newStudentClass.trim(),
          grade: newStudentGrade,
          school: teacherSchool || 'THPT',
        });
        createdList.push(created);
      }
      setRosterStudents((prev) => [...prev, ...createdList]);
      setBulkText('');
      setShowAddForm('none');
    } catch (err) {
      console.error('Bulk add students error:', err);
      setErrorMsg('Có lỗi khi nhập danh sách lớp. Vui lòng kiểm tra lại.');
    } finally {
      setIsAddingStudent(false);
    }
  };

  const handleDeleteRoster = async (rosterId: string) => {
    try {
      await deleteRosterStudent(rosterId);
      setRosterStudents((prev) => prev.filter((r) => r.id !== rosterId));
      setConfirmDeleteRosterId(null);
    } catch (err) {
      console.error('Delete roster student error:', err);
      setErrorMsg('Không thể xóa học sinh khỏi danh sách.');
    }
  };

  const handleExportStudentSummary = () => {
    const rows: StudentSummaryRow[] = filteredStudents.map((st) => {
      const latest = st.submissions[0];
      return {
        studentCode: st.studentCode,
        fullName: st.fullName,
        className: st.className,
        grade: st.grade,
        school: st.school,
        submissionCount: st.submissions.length,
        highestScore: st.highestScore,
        latestScore: st.latestScore,
        latestTopic: latest?.topicTitle || '',
        latestDate: latest?.timestamp ? new Date(latest.timestamp).toLocaleDateString('vi-VN') : '',
        statusLabel: st.submissions.length > 0 ? 'Đã nộp' : 'Chưa nộp',
      };
    });
    exportStudentSummaryCsv(rows, classFilter === 'all' ? 'TatCaLop' : classFilter);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500">
            Cổng Giáo Viên · Đồng bộ Firebase thời gian thực
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-display tracking-tight">
            Quản Lý Học Sinh, Bảng Điểm &amp; Kho MP3 Bài Nói
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAllData}
            disabled={isLoading}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          {subTab === 'gradebook' ? (
            <button
              type="button"
              onClick={() =>
                exportGradebookCsv(
                  filteredSubmissions,
                  classFilter === 'all' ? 'Bang_Diem_Noi_TatCa' : `Bang_Diem_Lop_${classFilter}`
                )
              }
              disabled={filteredSubmissions.length === 0}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Xuất Excel điểm (.csv)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleExportStudentSummary}
              disabled={filteredStudents.length === 0}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Xuất bảng điểm theo HS (.csv)</span>
            </button>
          )}
        </div>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-2 text-xs text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-600 font-semibold px-2 py-1"
          >
            Đóng
          </button>
        </div>
      )}

      {/* KPI Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Tổng bài nộp</div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-display tabular-nums mt-1">
            {kpis.totalSubs}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Phiếu chấm đã lưu</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Học sinh đã nộp</div>
          <div className="text-2xl sm:text-3xl font-black text-indigo-700 font-display tabular-nums mt-1">
            {kpis.submittedStudents}
            <span className="text-sm font-semibold text-slate-400"> / {kpis.totalStudents}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Theo bộ lọc hiện tại</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Điểm trung bình</div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 font-display tabular-nums mt-1">
            {kpis.avgScore.toFixed(1)}
            <span className="text-sm font-semibold text-slate-400"> / 10</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Thang điểm GDPT 2018</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Đạt chuẩn B1 (≥ 6.5)</div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700 font-display tabular-nums mt-1">
            {kpis.passRate}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Tỷ lệ đạt mục tiêu</div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Sub-tab & Filter Toolbar */}
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
              <button
                type="button"
                onClick={() => setSubTab('gradebook')}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  subTab === 'gradebook'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bảng điểm &amp; Phiếu chấm ({submissions.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('students')}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  subTab === 'students'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Danh sách Học sinh ({unifiedStudents.length})
              </button>
            </div>

            {subTab === 'students' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(showAddForm === 'single' ? 'none' : 'single')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Thêm 1 HS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(showAddForm === 'bulk' ? 'none' : 'bulk')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition-colors cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>Nhập nhanh cả lớp</span>
                </button>
              </div>
            )}
          </div>

          {/* Search & Dropdown Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên HS, mã HS, lớp, chủ đề..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">Tất cả các lớp</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Lớp {cls}
                </option>
              ))}
            </select>

            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">Tất cả các khối</option>
              <option value="10">Khối 10</option>
              <option value="11">Khối 11</option>
              <option value="12">Khối 12</option>
            </select>

            {subTab === 'gradebook' ? (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'graded' | 'reviewed')}
                className="min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">Mọi trạng thái duyệt</option>
                <option value="graded">AI đã chấm (Chờ GV duyệt)</option>
                <option value="reviewed">GV đã duyệt</option>
              </select>
            ) : (
              <select
                value={studentSubmitFilter}
                onChange={(e) =>
                  setStudentSubmitFilter(e.target.value as 'all' | 'submitted' | 'missing')
                }
                className="min-h-[42px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">Tất cả trạng thái nộp</option>
                <option value="submitted">Đã nộp bài</option>
                <option value="missing">Chưa nộp bài</option>
              </select>
            )}
          </div>

          {/* Add Single Student Form */}
          {subTab === 'students' && showAddForm === 'single' && (
            <form
              onSubmit={handleAddSingleStudent}
              className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="Nguyễn Minh Anh"
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã HS / STT</label>
                <input
                  type="text"
                  value={newStudentCode}
                  onChange={(e) => setNewStudentCode(e.target.value)}
                  placeholder="HS01"
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Lớp *</label>
                  <input
                    type="text"
                    required
                    value={newStudentClass}
                    onChange={(e) => setNewStudentClass(e.target.value)}
                    placeholder="11A1"
                    className="w-full min-h-[40px] px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Khối</label>
                  <select
                    value={newStudentGrade}
                    onChange={(e) => setNewStudentGrade(e.target.value as '10' | '11' | '12')}
                    className="w-full min-h-[40px] px-2 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="10">10</option>
                    <option value="11">11</option>
                    <option value="12">12</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={isAddingStudent}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isAddingStudent ? 'Đang lưu...' : 'Lưu HS'}
              </button>
            </form>
          )}

          {/* Bulk Add Class Roster Form */}
          {subTab === 'students' && showAddForm === 'bulk' && (
            <form
              onSubmit={handleBulkAddStudents}
              className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên lớp áp dụng *</label>
                  <input
                    type="text"
                    required
                    value={newStudentClass}
                    onChange={(e) => setNewStudentClass(e.target.value)}
                    placeholder="Ví dụ: 11A1"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Khối lớp</label>
                  <select
                    value={newStudentGrade}
                    onChange={(e) => setNewStudentGrade(e.target.value as '10' | '11' | '12')}
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="10">Khối 10</option>
                    <option value="11">Khối 11</option>
                    <option value="12">Khối 12</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isAddingStudent}
                    className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isAddingStudent ? 'Đang nhập danh sách...' : 'Thêm vào danh sách lớp'}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Dán danh sách học sinh (mỗi dòng 1 em, hỗ trợ định dạng &ldquo;Mã HS - Họ tên&rdquo; hoặc chỉ &ldquo;Họ tên&rdquo;)
                </label>
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'01 - Nguyễn Minh Anh\n02 - Trần Gia Huy\n03 - Lê Bảo Ngọc'}
                  className="w-full p-3 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </form>
          )}
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            <span>Đang đồng bộ danh sách học sinh và phiếu điểm...</span>
          </div>
        ) : subTab === 'gradebook' ? (
          /* ================= GRADEBOOK & SUBMISSIONS LIST ================= */
          filteredSubmissions.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-1">
              <div className="text-sm font-bold text-slate-700">Chưa có bài nộp nào phù hợp bộ lọc</div>
              <p className="text-xs text-slate-500">
                Khi học sinh đăng nhập và nộp bài nói, phiếu chấm và file MP3 sẽ tự động hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredSubmissions.map((sub) => {
                const subId = sub.id || '';
                const isPlayerOpen = openPlayerId === subId && Boolean(audioUrls[subId]);
                const isReviewing = reviewingId === subId;

                return (
                  <div key={subId} className="p-4 sm:p-5 hover:bg-slate-50/50 transition-colors space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Student & Topic Info */}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="font-bold text-slate-900 text-sm">
                            {sub.studentInfo?.name || 'Học sinh'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-indigo-700">
                            Lớp {sub.studentInfo?.className || '—'}
                          </span>
                          {sub.studentInfo?.studentCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">Mã: {sub.studentInfo.studentCode}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>
                            {sub.timestamp
                              ? new Date(sub.timestamp).toLocaleString('vi-VN', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                        </div>

                        <div className="text-sm font-semibold text-slate-800 truncate">
                          {sub.topicTitle}
                        </div>

                        {/* Subscores & Status line (Zero-pill clean text) */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                          <span>
                            Phát âm: <strong>{sub.rubricBreakdown.pronunciation.score.toFixed(1)}</strong>/3
                          </span>
                          <span>
                            Ngữ pháp: <strong>{sub.rubricBreakdown.grammar.score.toFixed(1)}</strong>/2.5
                          </span>
                          <span>
                            Từ vựng: <strong>{sub.rubricBreakdown.vocabulary.score.toFixed(1)}</strong>/2.5
                          </span>
                          <span>
                            Mạch lạc: <strong>{sub.rubricBreakdown.coherence.score.toFixed(1)}</strong>/2
                          </span>
                          <span
                            className={`font-semibold ${
                              sub.status === 'reviewed' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {sub.status === 'reviewed' ? '✓ GV đã duyệt' : '• Chờ GV duyệt'}
                          </span>
                        </div>

                        {sub.teacherNote && !isReviewing && (
                          <div className="text-xs text-indigo-900 bg-indigo-50/60 border border-indigo-100 rounded-lg px-2.5 py-1.5">
                            <strong>Nhận xét GV:</strong> {sub.teacherNote}
                          </div>
                        )}
                      </div>

                      {/* Score + Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-center min-w-[68px] tabular-nums">
                          <div className="text-lg font-black leading-none font-display">
                            {sub.overallScore.toFixed(1)}
                          </div>
                          <div className="text-[10px] text-slate-300 mt-0.5">
                            {sub.cefrLevel.split('-')[0].trim()}
                          </div>
                        </div>

                        {/* MP3 Audio Controls */}
                        {sub.hasAudio && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleTogglePlayMp3(sub)}
                              disabled={loadingAudioId === subId}
                              className={`min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                isPlayerOpen
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                              }`}
                            >
                              {loadingAudioId === subId ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                              <span>{isPlayerOpen ? 'Ẩn MP3' : 'Nghe MP3'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadMp3(sub)}
                              disabled={loadingAudioId === subId}
                              className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                              title="Tải file MP3 bài nói về máy"
                            >
                              <Download className="w-4 h-4" />
                              <span>Tải MP3</span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenReport(sub)}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Xem phiếu chấm</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => (isReviewing ? setReviewingId(null) : handleStartReview(sub))}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Duyệt điểm</span>
                        </button>

                        {confirmDeleteSubId === subId ? (
                          <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-xl px-2 py-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteSubmission(subId)}
                              className="min-h-[34px] px-2.5 text-xs font-bold text-white bg-rose-600 rounded-lg cursor-pointer"
                            >
                              Xóa hẳn
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSubId(null)}
                              className="min-h-[34px] px-2 text-xs text-slate-600 cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSubId(subId)}
                            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Xóa bài nộp"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline MP3 Audio Player */}
                    {isPlayerOpen && audioUrls[subId] && (
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-slate-700 font-semibold shrink-0">
                          <FileAudio className="w-4 h-4 text-indigo-600" />
                          <span>
                            MP3 ({Math.max(1, Math.round((sub.audioSizeBytes || 0) / 1024))} KB
                            {sub.audioDurationSec ? ` · ${sub.audioDurationSec}s` : ''})
                          </span>
                        </div>
                        <audio controls src={audioUrls[subId]} className="w-full h-10" />
                      </div>
                    )}

                    {/* Inline Teacher Review Form */}
                    {isReviewing && (
                      <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Điểm chốt (0–10)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="10"
                            value={reviewScore}
                            onChange={(e) => setReviewScore(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono font-bold bg-white border border-emerald-300 rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-7">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Nhận xét bổ sung của giáo viên
                          </label>
                          <input
                            type="text"
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            placeholder="Ví dụ: Phát âm rõ ràng, lưu ý thêm âm cuối /s/ và nối âm..."
                            className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-white border border-emerald-300 rounded-lg"
                          />
                        </div>
                        <div className="sm:col-span-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveReview(subId)}
                            disabled={isSavingReview}
                            className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isSavingReview ? 'Đang lưu...' : 'Xác nhận'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewingId(null)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* ================= STUDENT ROSTER DIRECTORY ================= */
          filteredStudents.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">Chưa có học sinh nào trong danh sách</div>
              <p className="text-xs text-slate-500">
                Bấm &ldquo;Nhập nhanh cả lớp&rdquo; hoặc chờ học sinh tự đăng nhập Google để xuất hiện tự động.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredStudents.map((st, idx) => (
                <div
                  key={st.key}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{st.fullName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-indigo-700">Lớp {st.className}</span>
                      {st.studentCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">Mã: {st.studentCode}</span>
                        </>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3">
                      <span
                        className={`font-semibold ${
                          st.submissions.length > 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {st.submissions.length > 0
                          ? `✓ Đã nộp ${st.submissions.length} bài`
                          : 'Chưa nộp bài'}
                      </span>
                      {st.submissions[0] && (
                        <span className="truncate max-w-xs">
                          Bài gần nhất: {st.submissions[0].topicTitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right tabular-nums">
                      <div className="text-[11px] text-slate-500">Cao nhất / Gần nhất</div>
                      <div className="text-sm font-black text-slate-900">
                        {st.highestScore !== null ? st.highestScore.toFixed(1) : '—'}
                        <span className="text-slate-400 font-normal"> / </span>
                        {st.latestScore !== null ? st.latestScore.toFixed(1) : '—'}
                      </div>
                    </div>

                    {st.submissions[0] && (
                      <button
                        type="button"
                        onClick={() => handleOpenReport(st.submissions[0])}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Phiếu mới nhất</span>
                      </button>
                    )}

                    {st.rosterId &&
                      (confirmDeleteRosterId === st.rosterId ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteRoster(st.rosterId!)}
                            className="min-h-[36px] px-2.5 text-xs font-bold text-white bg-rose-600 rounded-lg cursor-pointer"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRosterId(null)}
                            className="min-h-[36px] px-2 text-xs text-slate-600 cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRosterId(st.rosterId!)}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-400 cursor-pointer"
                          title="Xóa khỏi danh sách lớp"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
};
