import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#F4C44E]/30 bg-[#172D50]/90 px-4 py-2 text-xs font-semibold text-[#F0F4FA] transition-colors hover:border-[#F4C44E]/60 hover:bg-[#1B3140]"
      >
        <Download className="h-3.5 w-3.5 text-[#F4C44E]" />
        <span>تثبيت للعمل دون إنترنت</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#F4C44E]/30 bg-[#172D50]/90 px-4 py-2 text-xs font-semibold text-[#F0F4FA] transition-colors hover:border-[#F4C44E]/60 hover:bg-[#1B3140]"
        >
          <Download className="h-3.5 w-3.5 text-[#F4C44E]" />
          <span>تثبيت على آيفون</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="animate-modal-enter w-full max-w-sm rounded-2xl border border-[#F4C44E]/25 bg-[#15294A] p-6 text-right shadow-2xl">
              <h3 className="text-lg font-bold text-[#F0F4FA]">التثبيت على iPhone / iPad</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#F0F4FA]/80">
                1. اضغط على زر <strong>مشاركة</strong> في شريط Safari بالأسفل.
                <br />
                2. اختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#F4C44E] text-sm font-bold text-[#0A1428] transition-opacity hover:opacity-95"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
