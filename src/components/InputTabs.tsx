import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Play,
  Pause,
  Upload,
  Film,
  Link as LinkIcon,
  FileAudio,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Loader2,
  Sliders,
  Download,
  X,
  Lock,
  LogIn,
  GraduationCap,
} from 'lucide-react';
import {
  formatTime,
  fileToBase64,
  extractDriveFileId,
  extractAudioFromVideo,
  base64ToBlob,
  playChimeTone,
} from '../utils/audioUtils';
import {
  encodeMediaToMp3,
  buildMp3Filename,
  downloadBlobFile,
} from '../utils/mp3Encoder';
import { EncodedMp3Data, StudentInfo } from '../types';

export interface GradeSubmitPayload {
  media?: { mimeType: string; data: string };
  isVideo: boolean;
  mediaType: 'audio' | 'video' | 'drive';
  driveUrl?: string;
  videoFileName?: string;
  transcriptText?: string;
  mp3Data?: EncodedMp3Data | null;
}

interface InputTabsProps {
  onGradeSubmit: (payload: GradeSubmitPayload) => Promise<void>;
  isGrading: boolean;
  isAuthenticated: boolean;
  isClassConfirmed: boolean;
  onRequestSignIn: () => void;
  onRequestSelectClass: () => void;
  studentInfo?: StudentInfo;
  topicTitle?: string;
}

export const InputTabs: React.FC<InputTabsProps> = ({
  onGradeSubmit,
  isGrading,
  isAuthenticated,
  isClassConfirmed,
  onRequestSignIn,
  onRequestSelectClass,
  studentInfo,
  topicTitle,
}) => {
  const canSubmitAndRecord = isAuthenticated && isClassConfirmed;
  const [activeTab, setActiveTab] = useState<'record' | 'upload' | 'drive'>('record');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Tab 1: Live Microphone Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordSeconds, setRecordSeconds] = useState<number>(0);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedMp3, setRecordedMp3] = useState<EncodedMp3Data | null>(null);
  const [isEncodingMp3, setIsEncodingMp3] = useState<boolean>(false);
  const [isPlayingRecorded, setIsPlayingRecorded] = useState<boolean>(false);

  // Tab 2: File Upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadPlaybackSpeed, setUploadPlaybackSpeed] = useState<number>(1);
  const [extractAudioOnlyForVideo, setExtractAudioOnlyForVideo] = useState<boolean>(true);
  const [isProcessingVideoAudio, setIsProcessingVideoAudio] = useState<boolean>(false);

  // Tab 3: Google Drive Link state
  const [driveInputUrl, setDriveInputUrl] = useState<string>('');
  const [driveFileId, setDriveFileId] = useState<string | null>(null);
  const [isFetchingDrive, setIsFetchingDrive] = useState<boolean>(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFetchedMedia, setDriveFetchedMedia] = useState<{
    mimeType: string;
    base64Data: string;
  } | null>(null);
  const [driveFallbackText, setDriveFallbackText] = useState<string>('');
  const [useDriveFallback, setUseDriveFallback] = useState<boolean>(false);
  const [extractAudioOnlyForDrive, setExtractAudioOnlyForDrive] = useState<boolean>(true);

  // Audio recording refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const recordedAudioElementRef = useRef<HTMLAudioElement | null>(null);
  const uploadedVideoElementRef = useRef<HTMLVideoElement | null>(null);
  const recordedAudioUrlRef = useRef<string | null>(null);
  const uploadedPreviewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (recordedAudioUrlRef.current) URL.revokeObjectURL(recordedAudioUrlRef.current);
      if (uploadedPreviewUrlRef.current) URL.revokeObjectURL(uploadedPreviewUrlRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!driveInputUrl.trim()) {
      setDriveFileId(null);
      setDriveError(null);
      setDriveFetchedMedia(null);
      return;
    }
    const extracted = extractDriveFileId(driveInputUrl);
    setDriveFileId(extracted);
    setDriveError(null);
    setDriveFetchedMedia(null);
  }, [driveInputUrl]);

  // Tab 1: Live Audio Recording Handler
  const startRecording = async () => {
    setValidationError(null);
    if (!isAuthenticated) {
      setValidationError('Vui lòng đăng nhập Google trước khi bắt đầu ghi âm.');
      return;
    }
    if (!isClassConfirmed) {
      setValidationError('Vui lòng chọn lớp học trước khi bắt đầu ghi âm.');
      return;
    }
    try {
      setRecordedAudioBlob(null);
      setRecordedMp3(null);
      if (recordedAudioUrlRef.current) {
        URL.revokeObjectURL(recordedAudioUrlRef.current);
        recordedAudioUrlRef.current = null;
      }
      setRecordedAudioUrl(null);
      setRecordSeconds(0);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      drawWaveform();

      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
        'audio/wav',
      ];
      const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

      const mediaRecorder = new MediaRecorder(
        stream,
        selectedMime ? { mimeType: selectedMime } : undefined
      );
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const mime = mediaRecorder.mimeType || 'audio/webm';
        const rawBlob = new Blob(audioChunksRef.current, { type: mime });
        setRecordedAudioBlob(rawBlob);

        stream.getTracks().forEach((track) => track.stop());
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        if (audioContextRef.current) {
          audioContextRef.current.close().catch(() => {});
          audioContextRef.current = null;
        }

        // Convert recorded audio into compact standard MP3 immediately
        setIsEncodingMp3(true);
        try {
          const mp3 = await encodeMediaToMp3(rawBlob);
          setRecordedMp3(mp3);
          const mp3Url = URL.createObjectURL(mp3.blob);
          recordedAudioUrlRef.current = mp3Url;
          setRecordedAudioUrl(mp3Url);
        } catch (encodeErr) {
          console.warn('MP3 encoding fallback to raw recorded blob:', encodeErr);
          const rawUrl = URL.createObjectURL(rawBlob);
          recordedAudioUrlRef.current = rawUrl;
          setRecordedAudioUrl(rawUrl);
        } finally {
          setIsEncodingMp3(false);
        }
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      playChimeTone('start_record');

      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error starting recording:', err);
      setValidationError(
        'Không thể truy cập microphone. Vui lòng cấp quyền truy cập micro trong trình duyệt (hoặc trên điện thoại) rồi thử lại.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      playChimeTone('stop_record');
    }
  };

  const drawWaveform = () => {
    if (!canvasRef.current || !analyserRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      animFrameRef.current = requestAnimationFrame(render);
      analyser.getByteFrequencyData(dataArray);

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const barWidth = (canvas.width / bufferLength) * 2.2;
      let barHeight = 0;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = (dataArray[i] / 255) * canvas.height * 0.9;
        const gradient = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight);
        gradient.addColorStop(0, '#4f46e5');
        gradient.addColorStop(1, '#06b6d4');

        ctx.fillStyle = gradient;
        ctx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);
        x += barWidth;
      }
    };

    render();
  };

  const handleDownloadRecordedMp3 = () => {
    if (!recordedMp3) return;
    const filename = buildMp3Filename(
      studentInfo?.name || 'HocSinh',
      studentInfo?.className || '',
      topicTitle || 'Speaking',
      new Date().toISOString()
    );
    downloadBlobFile(recordedMp3.blob, filename);
  };

  // Tab 2: File Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValidationError(null);
    if (!isAuthenticated) {
      setValidationError('Vui lòng đăng nhập Google trước khi tải bài nói.');
      return;
    }
    if (!isClassConfirmed) {
      setValidationError('Vui lòng chọn lớp học trước khi tải bài nói.');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 40 * 1024 * 1024) {
      setValidationError(
        'File vượt quá kích thước cho phép (tối đa 40MB). Vui lòng chọn file nhẹ hơn hoặc thu âm trực tiếp.'
      );
      return;
    }

    if (uploadedPreviewUrlRef.current) {
      URL.revokeObjectURL(uploadedPreviewUrlRef.current);
      uploadedPreviewUrlRef.current = null;
    }
    setUploadedFile(file);
    const url = URL.createObjectURL(file);
    uploadedPreviewUrlRef.current = url;
    setUploadedPreviewUrl(url);
  };

  const handleSpeedChange = (speed: number) => {
    setUploadPlaybackSpeed(speed);
    if (uploadedVideoElementRef.current) {
      uploadedVideoElementRef.current.playbackRate = speed;
    }
  };

  // Tab 3: Google Drive Fetch Handler
  const handleFetchDriveMedia = async () => {
    if (!driveFileId) return;
    setValidationError(null);
    setIsFetchingDrive(true);
    setDriveError(null);

    try {
      const res = await fetch(`/api/drive-proxy?fileId=${encodeURIComponent(driveFileId)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Không thể tải file từ Google Drive');
      }

      setDriveFetchedMedia({
        mimeType: data.mimeType,
        base64Data: data.base64Data,
      });
    } catch (err: any) {
      setDriveError(err?.message || 'Không thể tải trực tiếp từ Drive do bảo mật Google.');
      setUseDriveFallback(true);
    } finally {
      setIsFetchingDrive(false);
    }
  };

  // Helper: best-effort convert any media Blob/File into compact MP3 for cloud archival
  const tryEncodeMp3 = async (source: Blob | File): Promise<EncodedMp3Data | null> => {
    try {
      return await encodeMediaToMp3(source);
    } catch (err) {
      console.warn('Could not encode MP3 for archive:', err);
      return null;
    }
  };

  // Final Submit Handler
  const handleSubmitGrading = async () => {
    setValidationError(null);
    if (!isAuthenticated) {
      setValidationError('Vui lòng đăng nhập Google để chấm điểm và lưu phiếu chấm, MP3.');
      return;
    }
    if (!isClassConfirmed) {
      setValidationError('Vui lòng chọn lớp học trước khi gửi chấm điểm.');
      return;
    }

    if (activeTab === 'record') {
      if (!recordedAudioBlob) {
        setValidationError('Vui lòng ghi âm phần nói trước khi gửi chấm.');
        return;
      }

      if (recordedMp3) {
        await onGradeSubmit({
          media: {
            mimeType: 'audio/mpeg',
            data: recordedMp3.base64,
          },
          isVideo: false,
          mediaType: 'audio',
          mp3Data: recordedMp3,
        });
      } else {
        setIsProcessingVideoAudio(true);
        try {
          const mp3 = await tryEncodeMp3(recordedAudioBlob);
          if (mp3) {
            setRecordedMp3(mp3);
            await onGradeSubmit({
              media: {
                mimeType: 'audio/mpeg',
                data: mp3.base64,
              },
              isVideo: false,
              mediaType: 'audio',
              mp3Data: mp3,
            });
          } else {
            const base64 = await fileToBase64(recordedAudioBlob);
            await onGradeSubmit({
              media: {
                mimeType: recordedAudioBlob.type || 'audio/webm',
                data: base64,
              },
              isVideo: false,
              mediaType: 'audio',
              mp3Data: null,
            });
          }
        } finally {
          setIsProcessingVideoAudio(false);
        }
      }
    } else if (activeTab === 'upload') {
      if (!uploadedFile) {
        setValidationError('Vui lòng chọn hoặc kéo thả file âm thanh/video để chấm điểm.');
        return;
      }

      const isVideoFile =
        uploadedFile.type.startsWith('video/') ||
        uploadedFile.name.toLowerCase().endsWith('.mp4') ||
        uploadedFile.name.toLowerCase().endsWith('.mov');

      setIsProcessingVideoAudio(true);
      try {
        // Produce MP3 for cloud storage & replay
        const mp3Data = await tryEncodeMp3(uploadedFile);

        if (isVideoFile && extractAudioOnlyForVideo) {
          if (mp3Data) {
            await onGradeSubmit({
              media: {
                mimeType: 'audio/mpeg',
                data: mp3Data.base64,
              },
              isVideo: false,
              mediaType: 'video',
              videoFileName: uploadedFile.name,
              mp3Data,
            });
          } else {
            try {
              const audioBlob = await extractAudioFromVideo(uploadedFile);
              const base64 = await fileToBase64(audioBlob);
              await onGradeSubmit({
                media: {
                  mimeType: 'audio/wav',
                  data: base64,
                },
                isVideo: false,
                mediaType: 'video',
                videoFileName: uploadedFile.name,
                mp3Data: null,
              });
            } catch {
              const base64 = await fileToBase64(uploadedFile);
              await onGradeSubmit({
                media: {
                  mimeType: uploadedFile.type || 'video/mp4',
                  data: base64,
                },
                isVideo: true,
                mediaType: 'video',
                videoFileName: uploadedFile.name,
                mp3Data: null,
              });
            }
          }
        } else {
          const base64 = await fileToBase64(uploadedFile);
          await onGradeSubmit({
            media: {
              mimeType: uploadedFile.type || (isVideoFile ? 'video/mp4' : 'audio/mpeg'),
              data: base64,
            },
            isVideo: isVideoFile,
            mediaType: isVideoFile ? 'video' : 'audio',
            videoFileName: uploadedFile.name,
            mp3Data,
          });
        }
      } finally {
        setIsProcessingVideoAudio(false);
      }
    } else if (activeTab === 'drive') {
      if (!driveFileId) {
        setValidationError('Vui lòng nhập đường link Google Drive hợp lệ.');
        return;
      }

      let currentMedia = driveFetchedMedia;

      if (!currentMedia && !driveFallbackText.trim()) {
        setIsFetchingDrive(true);
        setDriveError(null);
        try {
          const res = await fetch(`/api/drive-proxy?fileId=${encodeURIComponent(driveFileId)}`);
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Không thể tải file từ Google Drive');
          }
          currentMedia = {
            mimeType: data.mimeType,
            base64Data: data.base64Data,
          };
          setDriveFetchedMedia(currentMedia);
        } catch (err: any) {
          setDriveError(err?.message || 'Không thể tải trực tiếp từ Drive do bảo mật Google.');
          setUseDriveFallback(true);
          setIsFetchingDrive(false);
          return;
        } finally {
          setIsFetchingDrive(false);
        }
      }

      if (currentMedia) {
        const isVideo = currentMedia.mimeType.startsWith('video/');
        setIsProcessingVideoAudio(true);
        try {
          const mediaBlob = base64ToBlob(currentMedia.base64Data, currentMedia.mimeType);
          const mp3Data = await tryEncodeMp3(mediaBlob);

          if (isVideo && extractAudioOnlyForDrive) {
            if (mp3Data) {
              await onGradeSubmit({
                media: {
                  mimeType: 'audio/mpeg',
                  data: mp3Data.base64,
                },
                isVideo: false,
                mediaType: 'drive',
                driveUrl: driveInputUrl,
                mp3Data,
              });
            } else {
              try {
                const audioBlob = await extractAudioFromVideo(mediaBlob);
                const audioBase64 = await fileToBase64(audioBlob);
                await onGradeSubmit({
                  media: {
                    mimeType: 'audio/wav',
                    data: audioBase64,
                  },
                  isVideo: false,
                  mediaType: 'drive',
                  driveUrl: driveInputUrl,
                  mp3Data: null,
                });
              } catch {
                await onGradeSubmit({
                  media: {
                    mimeType: currentMedia.mimeType,
                    data: currentMedia.base64Data,
                  },
                  isVideo: true,
                  mediaType: 'drive',
                  driveUrl: driveInputUrl,
                  mp3Data: null,
                });
              }
            }
          } else {
            await onGradeSubmit({
              media: {
                mimeType: currentMedia.mimeType,
                data: currentMedia.base64Data,
              },
              isVideo,
              mediaType: 'drive',
              driveUrl: driveInputUrl,
              mp3Data,
            });
          }
        } finally {
          setIsProcessingVideoAudio(false);
        }
      } else if (useDriveFallback && driveFallbackText.trim()) {
        await onGradeSubmit({
          isVideo: true,
          mediaType: 'drive',
          driveUrl: driveInputUrl,
          transcriptText: driveFallbackText,
          mp3Data: null,
        });
      } else {
        setValidationError(
          'Vui lòng bấm nút "Tải & Phân tích Drive" hoặc nhập nội dung bài nói vào ô hỗ trợ.'
        );
      }
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Input Selector Tabs Header (Mobile-first 3-col grid -> Desktop flex) */}
      <div className="border-b border-slate-200 bg-slate-50/70 p-2 sm:p-3 grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab('record');
            setValidationError(null);
          }}
          className={`min-h-[44px] flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'record'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <Mic className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="truncate">Thu Âm Mic</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('upload');
            setValidationError(null);
          }}
          className={`min-h-[44px] flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'upload'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <Upload className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="truncate">Tải File</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('drive');
            setValidationError(null);
          }}
          className={`min-h-[44px] flex items-center justify-center sm:justify-start space-x-1.5 sm:space-x-2 px-2 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'drive'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
          }`}
        >
          <LinkIcon className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="truncate">Google Drive</span>
        </button>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* Login / Class Selection Gate Banner */}
        {!isAuthenticated ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/80 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-indigo-950">
                  Đăng nhập Google để mở khóa Ghi âm &amp; Chấm điểm
                </h4>
                <p className="text-xs text-indigo-800/90 mt-0.5 leading-relaxed">
                  Học sinh cần đăng nhập và chọn lớp trước khi bấm <strong>Bắt đầu Ghi Âm</strong> và <strong>Chấm điểm</strong> để hệ thống lưu phiếu điểm &amp; file MP3 về lớp.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center space-x-2 shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập Google</span>
            </button>
          </div>
        ) : !isClassConfirmed ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-amber-950">
                  Vui lòng chọn Lớp học để mở khóa Ghi âm &amp; Chấm điểm
                </h4>
                <p className="text-xs text-amber-900/90 mt-0.5 leading-relaxed">
                  Hãy chọn lớp của bạn ở khung phía trên (hoặc bấm nút bên cạnh) để phiếu điểm và file MP3 được lưu đúng danh sách lớp.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestSelectClass}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center space-x-2 shrink-0 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>Chọn lớp ngay</span>
            </button>
          </div>
        ) : null}

        {/* Inline Validation Error Banner */}
        {validationError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">{validationError}</span>
            </div>
            <button
              type="button"
              onClick={() => setValidationError(null)}
              aria-label="Đóng thông báo"
              className="p-1 text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ================= TAB 1: LIVE MIC RECORDING ================= */}
        {activeTab === 'record' && (
          <div className="space-y-4">
            <div className="text-center max-w-lg mx-auto">
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                Ghi Âm Bài Nói Trực Tiếp (Tự động xuất MP3)
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Thời gian khuyến nghị: 1:00 – 5:00 phút. Hệ thống tự chuyển sang chuẩn MP3 để lưu cùng phiếu điểm.
              </p>
            </div>

            {/* Visual Waveform Canvas */}
            <div className="relative rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden h-24 sm:h-28 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={600}
                height={112}
                className="w-full h-full object-cover"
              />
              {!isRecording && !recordedAudioUrl && !isEncodingMp3 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50/90 text-slate-400 text-xs px-4 text-center">
                  <Mic className="w-6 h-6 mb-1 text-slate-300" />
                  <span>Bấm nút bên dưới để bắt đầu thu âm bằng micro điện thoại hoặc máy tính</span>
                </div>
              )}

              {isEncodingMp3 && (
                <div className="absolute inset-0 flex items-center justify-center space-x-2 bg-slate-50/95 text-indigo-700 text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang chuyển bản ghi sang định dạng chuẩn .MP3...</span>
                </div>
              )}

              {isRecording && (
                <div className="absolute top-3 right-3 flex items-center space-x-2 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
                  <span className="w-2 h-2 rounded-full bg-rose-600" />
                  <span className="text-xs font-bold text-rose-700 font-mono tabular-nums">
                    REC · {formatTime(recordSeconds)}
                  </span>
                </div>
              )}
            </div>

            {/* Speaking Timer Indicator */}
            <div className="flex items-center justify-between text-xs text-slate-500 px-1">
              <span>Mục tiêu GDPT 2018: 1:00 - 5:00 phút</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  recordSeconds >= 60 && recordSeconds <= 300
                    ? 'text-emerald-600'
                    : recordSeconds > 300
                    ? 'text-amber-600'
                    : 'text-slate-700'
                }`}
              >
                Đã nói: {formatTime(recordSeconds)}
              </span>
            </div>

            {/* Recorder Controls (Thumb-friendly >= 48px on mobile) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={!canSubmitAndRecord || isGrading || isEncodingMp3}
                  className="min-h-[48px] flex items-center justify-center space-x-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-98 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed text-white font-bold text-sm shadow-sm shadow-indigo-100 transition-all cursor-pointer"
                >
                  {!canSubmitAndRecord ? <Lock className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
                  <span>
                    {!isAuthenticated
                      ? 'Đăng nhập để Bắt đầu Ghi Âm'
                      : !isClassConfirmed
                      ? 'Chọn lớp để Bắt đầu Ghi Âm'
                      : recordedAudioUrl
                      ? 'Ghi âm lại từ đầu'
                      : 'Bắt đầu Ghi Âm'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="min-h-[48px] flex items-center justify-center space-x-2 px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-98 text-white font-bold text-sm shadow-sm shadow-rose-100 transition-all cursor-pointer"
                >
                  <Square className="w-5 h-5 fill-current" />
                  <span>Hoàn tất &amp; Dừng Ghi Âm</span>
                </button>
              )}

              {recordedAudioUrl && !isRecording && !isEncodingMp3 && (
                <div className="flex items-center gap-2">
                  <audio
                    ref={recordedAudioElementRef}
                    src={recordedAudioUrl}
                    onPlay={() => setIsPlayingRecorded(true)}
                    onPause={() => setIsPlayingRecorded(false)}
                    onEnded={() => setIsPlayingRecorded(false)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!recordedAudioElementRef.current) return;
                      if (isPlayingRecorded) {
                        recordedAudioElementRef.current.pause();
                      } else {
                        recordedAudioElementRef.current.play();
                      }
                    }}
                    className="flex-1 sm:flex-initial min-h-[48px] flex items-center justify-center space-x-1.5 px-4 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {isPlayingRecorded ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                    <span>{isPlayingRecorded ? 'Tạm dừng' : 'Nghe lại'}</span>
                  </button>

                  {recordedMp3 && (
                    <button
                      type="button"
                      onClick={handleDownloadRecordedMp3}
                      className="min-h-[48px] flex items-center justify-center space-x-1.5 px-4 py-3 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-sm font-bold transition-colors cursor-pointer"
                      title="Tải file ghi âm chuẩn MP3 về máy"
                    >
                      <Download className="w-4 h-4" />
                      <span>Tải MP3</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {recordedMp3 && !isRecording && (
              <div className="flex items-center justify-center text-xs text-emerald-700 font-medium space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Đã sẵn sàng file MP3 ({(recordedMp3.sizeBytes / 1024).toFixed(0)} KB ·{' '}
                  {formatTime(recordedMp3.durationSec)})
                </span>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: FILE UPLOAD (AUDIO / VIDEO) ================= */}
        {activeTab === 'upload' && (
          <div className="space-y-4">
            <div className="text-center max-w-lg mx-auto">
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                Tải Lên Tệp Âm Thanh Hoặc Video Thuyết Trình
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Hỗ trợ Video (MP4, WebM, MOV) hoặc Audio (MP3, WAV, M4A). Dung lượng tối đa 40MB.
              </p>
            </div>

            {!uploadedFile ? (
              <label
                className={`border-2 border-dashed rounded-2xl p-7 sm:p-8 flex flex-col items-center justify-center transition-all text-center ${
                  canSubmitAndRecord
                    ? 'border-slate-300 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50/30 cursor-pointer'
                    : 'border-slate-200 bg-slate-100/70 opacity-70 cursor-not-allowed'
                }`}
              >
                <input
                  type="file"
                  accept="audio/*,video/*,.mp3,.wav,.m4a,.webm,.mp4,.mov"
                  onChange={handleFileUpload}
                  disabled={!canSubmitAndRecord}
                  className="hidden"
                />
                <div className="w-14 h-14 rounded-2xl bg-indigo-100/80 text-indigo-600 flex items-center justify-center mb-3 shadow-2xs">
                  <Film className="w-7 h-7" />
                </div>
                <span className="font-bold text-sm text-slate-800">
                  Chạm để chọn file ghi âm hoặc video trên máy
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  MP4, MOV, WebM, MP3, WAV, M4A (Tối đa 40MB)
                </span>
              </label>
            ) : (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      {uploadedFile.type.startsWith('video/') ? (
                        <Film className="w-5 h-5" />
                      ) : (
                        <FileAudio className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">
                        {uploadedFile.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB ·{' '}
                        {uploadedFile.type || 'Media file'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (uploadedPreviewUrlRef.current) {
                        URL.revokeObjectURL(uploadedPreviewUrlRef.current);
                        uploadedPreviewUrlRef.current = null;
                      }
                      setUploadedFile(null);
                      setUploadedPreviewUrl(null);
                    }}
                    className="min-h-[40px] text-xs font-semibold text-rose-600 hover:text-rose-800 px-3 py-2 hover:bg-rose-50 rounded-xl transition-colors shrink-0 cursor-pointer"
                  >
                    Đổi file
                  </button>
                </div>

                {uploadedPreviewUrl && (
                  <div className="space-y-3">
                    {uploadedFile.type.startsWith('video/') ? (
                      <div className="rounded-xl overflow-hidden bg-black max-h-72 flex items-center justify-center">
                        <video
                          ref={uploadedVideoElementRef}
                          src={uploadedPreviewUrl}
                          controls
                          className="w-full max-h-72 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="p-3 bg-white rounded-xl border border-slate-200">
                        <audio src={uploadedPreviewUrl} controls className="w-full" />
                      </div>
                    )}

                    {uploadedFile.type.startsWith('video/') && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <div className="flex items-center space-x-1.5 text-slate-600">
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Tốc độ:</span>
                          {[0.75, 1, 1.25, 1.5].map((speed) => (
                            <button
                              key={speed}
                              type="button"
                              onClick={() => handleSpeedChange(speed)}
                              className={`px-2 py-1 rounded font-semibold cursor-pointer ${
                                uploadPlaybackSpeed === speed
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              }`}
                            >
                              {speed}x
                            </button>
                          ))}
                        </div>

                        <label className="flex items-center space-x-2 text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={extractAudioOnlyForVideo}
                            onChange={(e) => setExtractAudioOnlyForVideo(e.target.checked)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-[11px] font-medium">
                            Trích xuất âm thanh MP3 (Chấm nhanh &amp; lưu MP3 gọn nhẹ)
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: GOOGLE DRIVE LINK ================= */}
        {activeTab === 'drive' && (
          <div className="space-y-4">
            <div className="text-center max-w-lg mx-auto">
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                Tích Hợp Video / Audio Từ Google Drive
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Dán link chia sẻ Google Drive (đặt quyền: &quot;Bất kỳ ai có đường liên kết đều có thể xem&quot;).
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative grow">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <LinkIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="url"
                    value={driveInputUrl}
                    onChange={(e) => setDriveInputUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/1a2b3c.../view?usp=sharing"
                    className="w-full min-h-[44px] pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleFetchDriveMedia}
                  disabled={!canSubmitAndRecord || !driveFileId || isFetchingDrive}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm transition-colors flex items-center justify-center space-x-1.5 shrink-0 cursor-pointer"
                >
                  {isFetchingDrive ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang tải file...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Tải &amp; Phân tích Drive</span>
                    </>
                  )}
                </button>
              </div>

              {driveFileId ? (
                <div className="flex items-center space-x-1.5 text-xs text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Đã nhận diện File ID:{' '}
                    <code className="bg-emerald-100/70 px-1 py-0.5 rounded">{driveFileId}</code>
                  </span>
                </div>
              ) : driveInputUrl.trim() ? (
                <div className="flex items-center space-x-1.5 text-xs text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Chưa nhận diện được ID Google Drive. Vui lòng kiểm tra lại link.</span>
                </div>
              ) : null}
            </div>

            {driveFileId && (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-950 aspect-video max-h-72">
                  <iframe
                    src={`https://drive.google.com/file/d/${driveFileId}/preview`}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media"
                    title="Google Drive Video Player"
                  />
                </div>

                {driveFetchedMedia && (
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold flex items-center space-x-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          Đã tải luồng {driveFetchedMedia.mimeType.startsWith('video/') ? 'video' : 'âm thanh'} từ Drive
                        </span>
                      </span>
                      <span className="font-mono bg-emerald-100/80 px-2 py-0.5 rounded text-[11px] text-emerald-900 font-bold shrink-0">
                        {((driveFetchedMedia.base64Data.length * 0.75) / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    </div>

                    {driveFetchedMedia.mimeType.startsWith('video/') && (
                      <div className="pt-2 border-t border-emerald-200/60 flex items-start space-x-2">
                        <input
                          type="checkbox"
                          id="drive-opt-audio"
                          checked={extractAudioOnlyForDrive}
                          onChange={(e) => setExtractAudioOnlyForDrive(e.target.checked)}
                          className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label
                          htmlFor="drive-opt-audio"
                          className="text-slate-700 cursor-pointer select-none leading-tight"
                        >
                          <strong className="text-indigo-900 font-bold">
                            Tối ưu âm thanh MP3 tự động (Khuyên dùng)
                          </strong>
                          <span className="block text-slate-500 text-[11px] mt-0.5">
                            Giảm dung lượng tải lên và lưu file MP3 gọn nhẹ cùng phiếu chấm.
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {driveError && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-2">
                    <div className="font-bold flex items-center space-x-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{driveError}</span>
                    </div>
                    <p className="text-slate-600">
                      Google Drive hạn chế tải trực tiếp đối với file lớn (&gt;25MB) hoặc chưa mở quyền công khai. Bạn có thể dán bản chép lời vào ô bên dưới để chấm song song:
                    </p>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Dán Transcript / Ghi chú lời nói của học sinh:
                      </label>
                      <textarea
                        rows={3}
                        value={driveFallbackText}
                        onChange={(e) => setDriveFallbackText(e.target.value)}
                        placeholder="Dán bản chép lời (transcript) hoặc nội dung học sinh đã trình bày..."
                        className="w-full p-2.5 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Global Submit For Grading Action Bar */}
        <div className="pt-4 border-t border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-500 text-center sm:text-left">
            {activeTab === 'record' && (
              <span>
                Trạng thái:{' '}
                <strong className="text-slate-700">
                  {recordedAudioBlob ? 'Đã ghi âm xong (MP3 sẵn sàng)' : 'Chưa ghi âm'}
                </strong>
              </span>
            )}
            {activeTab === 'upload' && (
              <span>
                Trạng thái:{' '}
                <strong className="text-slate-700">
                  {uploadedFile ? `Đã chọn: ${uploadedFile.name}` : 'Chưa tải file'}
                </strong>
              </span>
            )}
            {activeTab === 'drive' && (
              <span>
                Trạng thái:{' '}
                <strong className="text-slate-700">
                  {driveFileId
                    ? driveFetchedMedia
                      ? 'Đã sẵn sàng dữ liệu Drive'
                      : 'Đã nhúng link Drive'
                    : 'Chưa nhập link'}
                </strong>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleSubmitGrading}
            disabled={!canSubmitAndRecord || isGrading || isProcessingVideoAudio || isEncodingMp3}
            className="min-h-[48px] w-full sm:w-auto px-7 py-3.5 rounded-xl bg-linear-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-md shadow-indigo-200 active:scale-98 transition-all flex items-center justify-center space-x-2 cursor-pointer"
          >
            {!isAuthenticated ? (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                <span>Đăng nhập để Chấm Điểm &amp; Lưu Phiếu</span>
              </>
            ) : !isClassConfirmed ? (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                <span>Chọn lớp để Chấm Điểm &amp; Lưu Phiếu</span>
              </>
            ) : isGrading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>AI Đang Chấm &amp; Lưu Phiếu...</span>
              </>
            ) : isProcessingVideoAudio || isEncodingMp3 ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>Đang xử lý âm thanh MP3...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 shrink-0" />
                <span>Chấm Điểm &amp; Lưu Phiếu + MP3 (GDPT 2018)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
