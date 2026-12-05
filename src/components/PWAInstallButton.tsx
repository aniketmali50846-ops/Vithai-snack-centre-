import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#D95D1E] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B8470E]"
      >
        <Download className="h-3.5 w-3.5" />
        <span>अ‍ॅप इन्स्टॉल</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#E6E2DA] bg-white px-2.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F1EFEA] sm:px-3"
        aria-label="मोबाईल अ‍ॅप इन्स्टॉल करा"
      >
        <Smartphone className="h-4 w-4 text-[#D95D1E]" />
        <span className="hidden sm:inline">मोबाईल अ‍ॅप</span>
      </button>

      {showGuide && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="मोबाईल अ‍ॅप इन्स्टॉल मार्गदर्शक"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E6E2DA] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#1C1917]">
                फोनवर अ‍ॅप प्रमाणे इन्स्टॉल करा
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4]"
                aria-label="बंद करा"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#57534E]">
                <li>१. Safari मधील <strong>Share</strong> बटणावर टॅप करा.</li>
                <li>२. खाली स्क्रोल करून <strong>Add to Home Screen</strong> निवडा.</li>
                <li>३. <strong>Add</strong> दाबल्यावर हे अ‍ॅप तुमच्या होम स्क्रीनवर येईल.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#57534E]">
                <li>१. Android Chrome मधील उजव्या कोपऱ्यातील <strong>⋮ मेन्यू</strong> उघडा.</li>
                <li>२. <strong>Add to Home screen</strong> किंवा <strong>Install app</strong> निवडा.</li>
                <li>३. इन्स्टॉल झाल्यावर इंटरनेटशिवायही (Offline) बिलिंग व मेन्यू वापरता येईल.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#1C1917] py-2.5 text-sm font-semibold text-white hover:bg-[#292524]"
            >
              समजले
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
      <span className="inline-flex items-center gap-1.5">
        <WifiOff className="h-3.5 w-3.5" />
        ऑफलाईन मोड — सर्व बिले आणि डेटा तुमच्या मोबाईलमध्ये सुरक्षित सेव्ह होत आहेत.
      </span>
    </div>
  );
};
