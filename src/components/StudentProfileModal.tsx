import React, { useState, useEffect } from 'react';
import { X, User, Save, Check, Loader2, Cloud } from 'lucide-react';
import { StudentInfo } from '../types';

interface StudentProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentInfo: StudentInfo;
  isSignedIn: boolean;
  onSave: (info: StudentInfo) => Promise<void> | void;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  isOpen,
  onClose,
  studentInfo,
  isSignedIn,
  onSave,
}) => {
  const [formData, setFormData] = useState<StudentInfo>(studentInfo);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData({
        ...studentInfo,
        grade:
          studentInfo.grade ||
          (studentInfo.className.includes('10')
            ? '10'
            : studentInfo.className.includes('12')
            ? '12'
            : '11'),
        studentCode: studentInfo.studentCode || '',
        teacherName: studentInfo.teacherName || 'Trần Thị Hằng',
      });
      setIsSaved(false);
      setSaveError(null);
    }
  }, [studentInfo, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave({
        ...formData,
        name: formData.name.trim(),
        studentCode: (formData.studentCode || '').trim(),
        className: formData.className.trim(),
        school: formData.school.trim(),
        teacherName: (formData.teacherName || 'Trần Thị Hằng').trim(),
      });
      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
        onClose();
      }, 500);
    } catch (err: any) {
      setSaveError(err?.message || 'Không thể lưu hồ sơ. Vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs sm:p-4 print:hidden">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-w-md w-full max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                Hồ Sơ Học Sinh / Thí Sinh
              </h3>
              <p className="text-xs text-slate-500">
                {isSignedIn
                  ? 'Tự động đồng bộ lên bảng điểm giáo viên'
                  : 'Hiển thị trên phiếu chấm & file MP3'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {saveError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {saveError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Họ và Tên Học Sinh *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ví dụ: Nguyễn Minh Anh"
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Lớp Học *
              </label>
              <input
                type="text"
                required
                value={formData.className}
                onChange={(e) => {
                  const val = e.target.value;
                  const detectedGrade = val.includes('10')
                    ? '10'
                    : val.includes('12')
                    ? '12'
                    : val.includes('11')
                    ? '11'
                    : formData.grade || '11';
                  setFormData({ ...formData, className: val, grade: detectedGrade });
                }}
                placeholder="VD: 11A1, 12A2"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Mã HS / STT
              </label>
              <input
                type="text"
                value={formData.studentCode || ''}
                onChange={(e) => setFormData({ ...formData, studentCode: e.target.value })}
                placeholder="VD: 05 hoặc HS1105"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Khối Lớp
              </label>
              <select
                value={formData.grade || '11'}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    grade: e.target.value as '10' | '11' | '12',
                  })
                }
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="10">Khối 10 (GDPT 2018)</option>
                <option value="11">Khối 11 (GDPT 2018)</option>
                <option value="12">Khối 12 (GDPT 2018)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Giáo Viên Bộ Môn
              </label>
              <input
                type="text"
                value={formData.teacherName || ''}
                onChange={(e) => setFormData({ ...formData, teacherName: e.target.value })}
                placeholder="VD: Trần Thị Hằng"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Trường THPT *
            </label>
            <input
              type="text"
              required
              value={formData.school}
              onChange={(e) => setFormData({ ...formData, school: e.target.value })}
              placeholder="Ví dụ: THPT Nguyễn Huệ"
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {isSignedIn && (
            <div className="flex items-center space-x-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>Hồ sơ sẽ được lưu lên tài khoản Google để giáo viên tổng hợp điểm chính xác.</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : isSaved ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Đã lưu</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Lưu Hồ Sơ</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
