import React from 'react';
import {
  Mic,
  FileText,
  Users,
  User as UserIcon,
  LogIn,
  LogOut,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { StudentInfo } from '../types';

export type AppView = 'practice' | 'reports' | 'teacher';

interface HeaderProps {
  studentInfo: StudentInfo;
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onOpenProfile: () => void;
  reportsCount: number;
  user: User | null;
  isTeacher: boolean;
  isAuthLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  studentInfo,
  activeView,
  onChangeView,
  onOpenProfile,
  reportsCount,
  user,
  isTeacher,
  isAuthLoading,
  onSignIn,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 print:hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 md:h-16 gap-3">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => onChangeView('practice')}
            className="flex items-center space-x-2.5 text-left shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
          >
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-linear-to-tr from-indigo-600 to-blue-600 flex items-center justify-center text-white shadow-sm shadow-indigo-100">
              <Mic className="w-4 h-4 md:w-5 md:h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-lg md:text-xl tracking-tight text-slate-900 font-display leading-none">
                  V-Speak<span className="text-indigo-600"> AI</span>
                </span>
                <span className="hidden lg:inline-block text-[11px] font-semibold text-slate-500 border-l border-slate-200 pl-2">
                  GDPT 2018 · B1
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block leading-tight mt-0.5">
                Luyện Nói &amp; Quản Lý Điểm Tiếng Anh THPT
              </p>
            </div>
          </button>

          {/* Zone 2: Desktop Primary Navigation */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center space-x-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70"
          >
            <button
              type="button"
              onClick={() => onChangeView('practice')}
              className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeView === 'practice'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Luyện nói</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeView('reports')}
              className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeView === 'reports'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Phiếu chấm &amp; MP3</span>
              {reportsCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-indigo-100 text-indigo-700 tabular-nums">
                  {reportsCount}
                </span>
              )}
            </button>

            {isTeacher && (
              <button
                type="button"
                onClick={() => onChangeView('teacher')}
                className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeView === 'teacher'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:text-indigo-700'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Quản lý HS &amp; Điểm</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Account / Auth & Profile Controls */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            {/* Profile / Class button (only visible after Google sign-in) */}
            {user && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="flex items-center space-x-2 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors text-slate-700 cursor-pointer"
                title="Chọn lớp / Chỉnh sửa hồ sơ học sinh"
              >
                <UserIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                <div className="text-left max-w-[115px] sm:max-w-[150px] truncate">
                  <div className="text-xs font-bold leading-tight text-slate-900 truncate">
                    {studentInfo.name || user.displayName || 'Học sinh'}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight truncate">
                    {studentInfo.className ? `Lớp ${studentInfo.className}` : 'Chưa chọn lớp'}
                    {isTeacher ? ' · GV' : ''}
                  </div>
                </div>
              </button>
            )}

            {/* Auth Control */}
            {isAuthLoading ? (
              <div className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : user ? (
              <div className="flex items-center space-x-1.5">
                {isTeacher && (
                  <span
                    className="hidden sm:inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold"
                    title="Tài khoản Giáo viên quản trị"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>GV</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 transition-colors flex items-center space-x-1.5 text-xs font-semibold cursor-pointer"
                  title={`Đăng xuất (${user.email || user.displayName || 'Google'})`}
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className="hidden lg:inline">Đăng xuất</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center space-x-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Đăng nhập Google</span>
                <span className="sm:hidden">Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
