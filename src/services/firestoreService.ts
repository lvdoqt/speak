import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  db,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import {
  EncodedMp3Data,
  GradeResult,
  RosterStudent,
  StudentInfo,
  Topic,
  UserProfile,
} from '../types';
import { base64ToBlob } from '../utils/audioUtils';

const AUDIO_CHUNK_CHAR_SIZE = 240_000;
const MAX_AUDIO_CHUNKS = 18;

function clamp(val: number, min: number, max: number): number {
  const num = Number.isFinite(val) ? val : 0;
  return Math.max(min, Math.min(max, Math.round(num * 10) / 10));
}

function safeStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function safeGrade(val: unknown): '10' | '11' | '12' {
  const s = String(val || '').trim();
  if (s === '10' || s.includes('10')) return '10';
  if (s === '12' || s.includes('12')) return '12';
  return '11';
}

function safeTopicGrade(val: unknown): '10' | '11' | '12' | 'Tự do' {
  const s = String(val || '').trim();
  if (s === '10' || s === '11' || s === '12') return s;
  return 'Tự do';
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

/**
 * Remove any undefined values recursively before writing to Firestore.
 */
function stripUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object' && !(input instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return input;
}

export function generateSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function checkIsTeacher(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    // Non-admin users may receive permission denied if checking another path,
    // but owner get on admins/{uid} is permitted; still handle gracefully.
    console.warn('Admin check warning:', error);
    return false;
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: d.uid,
      role: d.role === 'teacher' ? 'teacher' : 'student',
      fullName: d.fullName || '',
      studentCode: d.studentCode || '',
      className: d.className || '',
      grade: safeGrade(d.grade),
      school: d.school || '',
      teacherName: d.teacherName || 'Trần Thị Hằng',
      email: d.email || '',
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  user: User,
  info: StudentInfo,
  isTeacher: boolean
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const existingSnap = await getDoc(ref);

    const payloadBase = {
      fullName: safeStr(info.name || user.displayName || 'Học sinh', 120) || 'Học sinh',
      studentCode: safeStr(info.studentCode || '', 40),
      className: safeStr(info.className || '11A1', 40) || '11A1',
      grade: safeGrade(info.grade || info.className),
      school: safeStr(info.school || 'THPT', 150),
      teacherName: safeStr(info.teacherName || 'Trần Thị Hằng', 120),
      email: safeStr(user.email || info.email || '', 150),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(ref, payloadBase);
    } else {
      await setDoc(ref, {
        uid: user.uid,
        role: isTeacher ? 'teacher' : 'student',
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    }

    return {
      uid: user.uid,
      role: existingSnap.exists()
        ? (existingSnap.data().role === 'teacher' ? 'teacher' : 'student')
        : isTeacher
        ? 'teacher'
        : 'student',
      fullName: payloadBase.fullName,
      studentCode: payloadBase.studentCode,
      className: payloadBase.className,
      grade: payloadBase.grade,
      school: payloadBase.school,
      teacherName: payloadBase.teacherName,
      email: payloadBase.email,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listStudentUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: d.uid || docSnap.id,
        role: d.role === 'teacher' ? 'teacher' : 'student',
        fullName: d.fullName || '',
        studentCode: d.studentCode || '',
        className: d.className || '',
        grade: safeGrade(d.grade),
        school: d.school || '',
        teacherName: d.teacherName || '',
        email: d.email || '',
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateStudentUserByTeacher(
  uid: string,
  updates: Partial<Pick<UserProfile, 'fullName' | 'studentCode' | 'className' | 'grade' | 'school' | 'teacherName'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...(updates.fullName !== undefined ? { fullName: safeStr(updates.fullName, 120) || 'Học sinh' } : {}),
      ...(updates.studentCode !== undefined ? { studentCode: safeStr(updates.studentCode, 40) } : {}),
      ...(updates.className !== undefined ? { className: safeStr(updates.className, 40) || '11A1' } : {}),
      ...(updates.grade !== undefined ? { grade: safeGrade(updates.grade) } : {}),
      ...(updates.school !== undefined ? { school: safeStr(updates.school, 150) } : {}),
      ...(updates.teacherName !== undefined ? { teacherName: safeStr(updates.teacherName, 120) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== TEACHER CLASS ROSTER ====================

export async function listRosterStudents(): Promise<RosterStudent[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: d.id || docSnap.id,
          fullName: d.fullName || '',
          studentCode: d.studentCode || '',
          className: d.className || '',
          grade: safeGrade(d.grade),
          school: d.school || '',
          notes: d.notes || '',
          createdByUid: d.createdByUid || '',
          createdAt: tsToIso(d.createdAt),
          updatedAt: tsToIso(d.updatedAt),
        };
      })
      .sort((a, b) => a.className.localeCompare(b.className) || a.fullName.localeCompare(b.fullName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createRosterStudent(
  teacherUid: string,
  input: {
    fullName: string;
    studentCode?: string;
    className: string;
    grade: '10' | '11' | '12';
    school?: string;
    notes?: string;
  }
): Promise<RosterStudent> {
  const id = generateSafeDocId('stu');
  const path = `students/${id}`;
  try {
    const data = {
      id,
      fullName: safeStr(input.fullName, 120) || 'Học sinh',
      studentCode: safeStr(input.studentCode || '', 40),
      className: safeStr(input.className, 40) || '11A1',
      grade: safeGrade(input.grade),
      school: safeStr(input.school || 'THPT', 150),
      notes: safeStr(input.notes || '', 300),
      createdByUid: teacherUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'students', id), data);
    return {
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteRosterStudent(rosterId: string): Promise<void> {
  const path = `students/${rosterId}`;
  try {
    await deleteDoc(doc(db, 'students', rosterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== SUBMISSIONS & CHUNKED MP3 STORAGE ====================

function mapSubmissionDoc(docId: string, d: Record<string, any>): GradeResult {
  const report = d.reportData || {};
  return {
    id: d.id || docId,
    timestamp: tsToIso(d.createdAt),
    studentUid: d.studentUid || '',
    topicId: d.topicId || '',
    topicTitle: d.topicTitle || 'Speaking Topic',
    topicGrade: d.grade || '11',
    studentInfo: {
      name: d.studentName || 'Học sinh',
      studentCode: d.studentCode || '',
      className: d.className || '',
      grade: safeGrade(d.grade),
      school: d.school || 'THPT',
      teacherName: d.teacherName || 'Trần Thị Hằng',
      email: d.studentEmail || '',
    },
    mediaType: d.mediaType || 'audio',
    driveUrl: report.driveUrl,
    videoFileName: report.videoFileName,
    hasAudio: Boolean(d.hasAudio),
    audioMimeType: d.audioMimeType || 'audio/mpeg',
    audioSizeBytes: Number(d.audioSizeBytes || 0),
    audioDurationSec: Number(d.audioDurationSec || 0),
    audioChunkCount: Number(d.audioChunkCount || 0),
    status: d.status === 'reviewed' ? 'reviewed' : 'graded',
    teacherNote: d.teacherNote || '',
    savedToCloud: true,
    overallScore: Number(d.overallScore || 0),
    cefrLevel: d.cefrLevel || 'B1',
    executiveSummary: report.executiveSummary || { english: '', vietnamese: '' },
    rubricBreakdown: report.rubricBreakdown || {
      pronunciation: { score: Number(d.pronunciationScore || 0), maxScore: 3, feedbackVi: '' },
      grammar: { score: Number(d.grammarScore || 0), maxScore: 2.5, feedbackVi: '' },
      vocabulary: { score: Number(d.vocabularyScore || 0), maxScore: 2.5, feedbackVi: '' },
      coherence: { score: Number(d.coherenceScore || 0), maxScore: 2, feedbackVi: '' },
    },
    presentationDelivery: report.presentationDelivery,
    transcription: report.transcription || { fullText: '' },
    mistakes: Array.isArray(report.mistakes) ? report.mistakes : [],
    sampleHighScoringResponse: report.sampleHighScoringResponse || { targetBand: 'B1+/B2', script: '' },
    gdptNextStepsTips: Array.isArray(report.gdptNextStepsTips) ? report.gdptNextStepsTips : [],
  };
}

export async function saveSubmissionWithMp3(params: {
  user: User;
  studentInfo: StudentInfo;
  topic: Topic;
  result: GradeResult;
  mp3Data?: EncodedMp3Data | null;
}): Promise<GradeResult> {
  const { user, studentInfo, topic, result, mp3Data } = params;
  const submissionId = generateSafeDocId('sub');
  const path = `submissions/${submissionId}`;

  const reportDataClean: Record<string, unknown> = stripUndefined({
    executiveSummary: result.executiveSummary || { english: '', vietnamese: '' },
    rubricBreakdown: result.rubricBreakdown,
    transcription: {
      fullText: safeStr(result.transcription?.fullText || '', 25000),
      annotatedTokens: (result.transcription?.annotatedTokens || []).slice(0, 600),
    },
    mistakes: (result.mistakes || []).slice(0, 50),
    sampleHighScoringResponse: result.sampleHighScoringResponse || { targetBand: 'B1+/B2', script: '' },
    gdptNextStepsTips: (result.gdptNextStepsTips || [])
      .slice(0, 15)
      .map((t) => safeStr(t, 400))
      .filter(Boolean),
    ...(result.presentationDelivery ? { presentationDelivery: result.presentationDelivery } : {}),
    ...(result.driveUrl ? { driveUrl: safeStr(result.driveUrl, 400) } : {}),
    ...(result.videoFileName ? { videoFileName: safeStr(result.videoFileName, 200) } : {}),
  });

  const overallScore = clamp(result.overallScore, 0, 10);
  const pronunciationScore = clamp(result.rubricBreakdown?.pronunciation?.score ?? 0, 0, 3);
  const grammarScore = clamp(result.rubricBreakdown?.grammar?.score ?? 0, 0, 2.5);
  const vocabularyScore = clamp(result.rubricBreakdown?.vocabulary?.score ?? 0, 0, 2.5);
  const coherenceScore = clamp(result.rubricBreakdown?.coherence?.score ?? 0, 0, 2);

  try {
    // Step 1: Write parent submission document first (Master Gate)
    await setDoc(doc(db, 'submissions', submissionId), {
      id: submissionId,
      studentUid: user.uid,
      studentName: safeStr(studentInfo.name || user.displayName || 'Học sinh', 120) || 'Học sinh',
      studentCode: safeStr(studentInfo.studentCode || '', 40),
      studentEmail: safeStr(user.email || studentInfo.email || '', 150),
      className: safeStr(studentInfo.className || '11A1', 40) || '11A1',
      grade: safeTopicGrade(topic.grade === 'custom' ? 'Tự do' : topic.grade),
      school: safeStr(studentInfo.school || 'THPT', 150),
      teacherName: safeStr(studentInfo.teacherName || 'Trần Thị Hằng', 120),
      topicId: safeStr(topic.id || '', 100),
      topicTitle: safeStr(topic.title || 'Speaking Topic', 200) || 'Speaking Topic',
      mediaType: result.mediaType || 'audio',
      hasAudio: false,
      audioMimeType: 'audio/mpeg',
      audioSizeBytes: 0,
      audioDurationSec: 0,
      audioChunkCount: 0,
      overallScore,
      cefrLevel: safeStr(result.cefrLevel || 'B1', 120) || 'B1',
      pronunciationScore,
      grammarScore,
      vocabularyScore,
      coherenceScore,
      status: 'graded',
      teacherNote: '',
      reportData: reportDataClean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  let hasAudio = false;
  let audioChunkCount = 0;
  let audioSizeBytes = 0;
  let audioDurationSec = 0;

  // Step 2: Upload MP3 base64 chunks into subcollection
  if (mp3Data && mp3Data.base64 && mp3Data.base64.length > 0) {
    const chunks: string[] = [];
    for (let i = 0; i < mp3Data.base64.length; i += AUDIO_CHUNK_CHAR_SIZE) {
      chunks.push(mp3Data.base64.slice(i, i + AUDIO_CHUNK_CHAR_SIZE));
    }

    if (chunks.length > 0 && chunks.length <= MAX_AUDIO_CHUNKS) {
      try {
        for (let idx = 0; idx < chunks.length; idx++) {
          const chunkId = `chunk_${idx}`;
          await setDoc(doc(db, 'submissions', submissionId, 'audioChunks', chunkId), {
            index: idx,
            studentUid: user.uid,
            data: chunks[idx],
            createdAt: serverTimestamp(),
          });
        }

        hasAudio = true;
        audioChunkCount = chunks.length;
        audioSizeBytes = Math.min(5_000_000, Math.round(mp3Data.sizeBytes));
        audioDurationSec = Math.min(1200, Math.max(0, Math.round(mp3Data.durationSec)));

        await updateDoc(doc(db, 'submissions', submissionId), {
          hasAudio: true,
          audioMimeType: 'audio/mpeg',
          audioSizeBytes,
          audioDurationSec,
          audioChunkCount,
          updatedAt: serverTimestamp(),
        });
      } catch (audioErr) {
        // Parent grading report is already safely persisted; log audio error clearly
        console.error('Failed to persist MP3 audio chunks:', audioErr);
      }
    }
  }

  return {
    ...result,
    id: submissionId,
    studentUid: user.uid,
    topicId: topic.id,
    savedToCloud: true,
    hasAudio,
    audioMimeType: 'audio/mpeg',
    audioSizeBytes,
    audioDurationSec,
    audioChunkCount,
    status: 'graded',
    teacherNote: '',
  };
}

export async function listMySubmissions(uid: string): Promise<GradeResult[]> {
  const path = 'submissions';
  try {
    const q = query(collection(db, path), where('studentUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapSubmissionDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllSubmissions(): Promise<GradeResult[]> {
  const path = 'submissions';
  try {
    const q = query(collection(db, path), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => mapSubmissionDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSubmissionMp3Blob(submissionId: string): Promise<Blob | null> {
  const path = `submissions/${submissionId}/audioChunks`;
  try {
    const q = query(collection(db, 'submissions', submissionId, 'audioChunks'), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const ordered = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return { index: Number(d.index || 0), data: String(d.data || '') };
      })
      .sort((a, b) => a.index - b.index);

    const fullBase64 = ordered.map((c) => c.data).join('');
    if (!fullBase64) return null;
    return base64ToBlob(fullBase64, 'audio/mpeg');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewSubmissionByTeacher(
  submissionId: string,
  updates: {
    status: 'graded' | 'reviewed';
    teacherNote: string;
    overallScore: number;
  }
): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      status: updates.status,
      teacherNote: safeStr(updates.teacherNote, 1000),
      overallScore: clamp(updates.overallScore, 0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubmissionWithAudio(submissionId: string): Promise<void> {
  const chunksPath = `submissions/${submissionId}/audioChunks`;
  try {
    // Delete audio chunks first while parent document still exists (Master Gate requirement)
    const chunksSnap = await getDocs(query(collection(db, 'submissions', submissionId, 'audioChunks'), limit(20)));
    for (const chunkDoc of chunksSnap.docs) {
      await deleteDoc(doc(db, 'submissions', submissionId, 'audioChunks', chunkDoc.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chunksPath);
  }

  const subPath = `submissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'submissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, subPath);
  }
}
