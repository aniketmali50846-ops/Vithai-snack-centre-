import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cloud,
  ExternalLink,
  LocateFixed,
  LogOut,
  MapPin,
  X,
} from 'lucide-react';
import { ShopSettings } from '../types/pos';

interface SettingsModalProps {
  isOpen: boolean;
  settings: ShopSettings;
  user: User | null;
  cloudSyncing: boolean;
  onSignIn: () => Promise<unknown>;
  onSignOut: () => Promise<unknown>;
  onSave: (patch: Partial<ShopSettings>) => Promise<void> | void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  user,
  cloudSyncing,
  onSignIn,
  onSignOut,
  onSave,
  onClose,
}) => {
  const [form, setForm] = useState<ShopSettings>(settings);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(settings);
      setLocError('');
      setAuthError('');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleGetCurrentLocation = () => {
    if (!('geolocation' in navigator)) {
      setLocError('या डिव्हाइसवर GPS लोकेशन उपलब्ध नाही.');
      return;
    }
    setLocLoading(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
        setForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          googleMapsUrl: mapsUrl,
        }));
        setLocLoading(false);
      },
      () => {
        setLocError('लोकेशन परवानगी मिळाली नाही. कृपया लिंक स्वतः पेस्ट करा.');
        setLocLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    const result = (await onSignIn()) as
      | { success?: boolean; cancelled?: boolean; errorMessage?: string }
      | undefined;
    if (result && !result.success && !result.cancelled && result.errorMessage) {
      setAuthError(result.errorMessage);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      ...form,
      shopName: form.shopName.trim() || 'विठाई Snack Centre',
      phone: form.phone.trim(),
      address: form.address.trim(),
      googleMapsUrl: form.googleMapsUrl.trim(),
      receiptFooter: form.receiptFooter.trim() || 'धन्यवाद! पुन्हा भेट द्या!',
    });
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="दुकान सेटिंग्ज"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E6E2DA] bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E2DA] px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            दुकान, लोकेशन व Firebase सेटिंग्ज
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4]"
            aria-label="बंद करा"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Firebase Cloud Account Sync Section */}
          <div className="rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-[#D95D1E]" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Firebase सर्व-डिव्हाइस सिंक
                  </div>
                  {user ? (
                    <p className="mt-0.5 break-all text-xs text-[#15803D]">
                      जोडलेले खाते: <span className="font-medium">{user.email}</span>
                      {cloudSyncing ? ' · सिंक सुरू...' : ' · सर्व डेटा क्लाउडवर सुरक्षित'}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-[#57534E]">
                      कोणत्याही मोबाईल किंवा लॅपटॉपवर डेटा उघडण्यासाठी Google ने साइन-इन करा.
                    </p>
                  )}
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => onSignOut()}
                  className="flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E6E2DA] bg-white px-3.5 text-xs font-semibold text-[#57534E] hover:bg-red-50 hover:text-red-700 sm:w-auto"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>बाहेर पडा</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="min-h-[42px] w-full shrink-0 rounded-xl bg-[#1C1917] px-4 text-xs font-semibold text-white hover:bg-[#292524] sm:w-auto"
                >
                  Google लॉगिन
                </button>
              )}
            </div>
            {authError && <p className="mt-2 text-xs text-red-600">{authError}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
              दुकानाचे नाव
            </label>
            <input
              type="text"
              value={form.shopName}
              onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              maxLength={100}
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
              टॅगलाईन / विशेष ओळ
            </label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              maxLength={140}
              placeholder="दाबेली · भेळ · पाणीपुरी"
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                संपर्क मोबाईल क्र. (बिलावर दिसेल)
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                maxLength={20}
                placeholder="9730762411"
                className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 font-mono text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                UPI आयडी (पर्यायी)
              </label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                maxLength={100}
                placeholder="उदा. vithaisnacks@ybl"
                className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
              दुकानाचा पत्ता (बिलावर छापण्यासाठी)
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              maxLength={240}
              placeholder="जुळेवाडी, माऊली क्लिनिक शेजारी"
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Google Location Section */}
          <div className="space-y-2.5 rounded-2xl border border-[#E6E2DA] bg-[#FAF9F6] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                <MapPin className="h-4 w-4 shrink-0 text-[#D95D1E]" />
                <span>Google Maps लोकेशन लिंक</span>
              </label>
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                disabled={locLoading}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D95D1E]/30 bg-white px-3 text-xs font-semibold text-[#B8470E] hover:bg-[#FFF7F2]"
              >
                <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                <span>{locLoading ? 'शोधत आहे...' : 'सध्याचे GPS लोकेशन घ्या'}</span>
              </button>
            </div>

            <input
              type="url"
              value={form.googleMapsUrl}
              onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
              maxLength={500}
              placeholder="https://maps.google.com/?q=..."
              className="min-h-[42px] w-full rounded-xl border border-[#E6E2DA] bg-white px-3 text-xs text-[#1C1917] focus:border-[#D95D1E] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
              {form.latitude !== 0 && form.longitude !== 0 ? (
                <span className="font-mono tabular-nums">
                  GPS: {form.latitude}, {form.longitude}
                </span>
              ) : (
                <span>Google Maps ची लिंक पेस्ट करा किंवा GPS बटण दाबा</span>
              )}

              {form.googleMapsUrl && (
                <a
                  href={form.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#D95D1E] hover:underline"
                >
                  <span>Maps वर पहा</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {locError && <p className="text-xs text-red-600">{locError}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
              बिलाच्या तळाशी संदेश
            </label>
            <input
              type="text"
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              maxLength={160}
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#E6E2DA] px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F8F7F4]"
            >
              रद्द करा
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#D95D1E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B8470E]"
            >
              सेव्ह करा
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
