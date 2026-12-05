import React, { useRef, useState } from 'react';
import { Camera, Check, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { MenuCategory, MenuItem, PricingMode } from '../types/pos';
import { formatCurrency } from '../utils/formatters';
import { compressImageFile } from '../utils/imageUtils';
import { ItemThumbnail } from './ItemThumbnail';

interface MenuManagerViewProps {
  menuItems: MenuItem[];
  onAddItem: (item: Omit<MenuItem, 'id' | 'createdAt'>) => void;
  onUpdateItem: (id: string, patch: Partial<MenuItem>) => void;
  onDeleteItem: (id: string) => void;
}

const CATEGORIES: MenuCategory[] = ['चाट', 'दाबेली', 'स्पेशल', 'इतर'];

export const MenuManagerView: React.FC<MenuManagerViewProps> = ({
  menuItems,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>('चाट');
  const [pricingMode, setPricingMode] = useState<PricingMode>('half_full');
  const [singlePrice, setSinglePrice] = useState('');
  const [halfPrice, setHalfPrice] = useState('');
  const [fullPrice, setFullPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [available, setAvailable] = useState(true);
  const [photoError, setPhotoError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Quick inline rate edit state per card
  const [inlineRateId, setInlineRateId] = useState<string | null>(null);
  const [inlineSingle, setInlineSingle] = useState('');
  const [inlineHalf, setInlineHalf] = useState('');
  const [inlineFull, setInlineFull] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const openAddModal = () => {
    setEditingItem(null);
    setName('');
    setCategory('चाट');
    setPricingMode('single');
    setSinglePrice('');
    setHalfPrice('');
    setFullPrice('');
    setImageUrl('');
    setAvailable(true);
    setPhotoError('');
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setPricingMode(item.pricingMode);
    setSinglePrice(String(item.singlePrice));
    setHalfPrice(String(item.halfPrice));
    setFullPrice(String(item.fullPrice));
    setImageUrl(item.imageUrl);
    setAvailable(item.available);
    setPhotoError('');
    setModalOpen(true);
  };

  const startInlineRateEdit = (item: MenuItem) => {
    setInlineRateId(item.id);
    setInlineSingle(String(item.singlePrice));
    setInlineHalf(String(item.halfPrice));
    setInlineFull(String(item.fullPrice));
  };

  const saveInlineRateEdit = (item: MenuItem) => {
    if (item.pricingMode === 'single') {
      onUpdateItem(item.id, {
        singlePrice: Math.max(0, Number(inlineSingle) || 0),
      });
    } else {
      onUpdateItem(item.id, {
        halfPrice: Math.max(0, Number(inlineHalf) || 0),
        fullPrice: Math.max(0, Number(inlineFull) || 0),
      });
    }
    setInlineRateId(null);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'फोटो अपलोड करता आला नाही.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    const single = Math.max(0, Number(singlePrice) || 0);
    const half = Math.max(0, Number(halfPrice) || 0);
    const full = Math.max(0, Number(fullPrice) || 0);

    const payload = {
      name: trimmed,
      category,
      pricingMode,
      singlePrice: pricingMode === 'single' ? single : full,
      halfPrice: pricingMode === 'half_full' ? half : single,
      fullPrice: pricingMode === 'half_full' ? full : single,
      imageUrl,
      available,
    };

    if (editingItem) {
      onUpdateItem(editingItem.id, payload);
    } else {
      onAddItem(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C1917]">
            मेनू व दर पत्रक
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            एकूण {menuItems.length} पदार्थ · एकच दर किंवा हाफ/फुल दर तुमच्या सोयीने फिक्स करा
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#D95D1E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B8470E]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>नवीन आयटम जोडा</span>
        </button>
      </div>

      {/* Menu Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {menuItems.map((item) => {
          const isEditingRate = inlineRateId === item.id;

          return (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white"
            >
              <ItemThumbnail name={item.name} imageUrl={item.imageUrl} className="h-40 w-full" />

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#78716C]">
                        {item.category} ·{' '}
                        {item.pricingMode === 'single' ? 'एकच दर (नग)' : 'हाफ व फुल'} ·{' '}
                        {item.available ? 'मेनूत चालू' : 'बंद'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateItem(item.id, { available: !item.available })}
                      className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        item.available
                          ? 'border-[#15803D]/30 bg-[#15803D]/10 text-[#15803D]'
                          : 'border-[#E6E2DA] bg-[#F8F7F4] text-[#78716C]'
                      }`}
                    >
                      {item.available ? 'उपलब्ध' : 'बंद'}
                    </button>
                  </div>

                  {/* Quick Inline Price Display / Editor */}
                  <div className="mt-3 border-t border-[#EFECE6] pt-3">
                    {isEditingRate ? (
                      <div className="space-y-2.5">
                        {item.pricingMode === 'single' ? (
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#57534E]">
                              नवीन दर (₹)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={inlineSingle}
                              onChange={(e) => setInlineSingle(e.target.value)}
                              className="min-h-[40px] w-full rounded-xl border border-[#D95D1E] bg-[#FAF9F6] px-3 font-mono text-sm font-bold tabular-nums focus:bg-white focus:outline-none"
                              autoFocus
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-[#57534E]">
                                हाफ दर (₹)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={inlineHalf}
                                onChange={(e) => setInlineHalf(e.target.value)}
                                className="min-h-[40px] w-full rounded-xl border border-[#D95D1E] bg-[#FAF9F6] px-3 font-mono text-sm font-bold tabular-nums focus:bg-white focus:outline-none"
                                autoFocus
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-[#57534E]">
                                फुल दर (₹)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={inlineFull}
                                onChange={(e) => setInlineFull(e.target.value)}
                                className="min-h-[40px] w-full rounded-xl border border-[#D95D1E] bg-[#FAF9F6] px-3 font-mono text-sm font-bold tabular-nums focus:bg-white focus:outline-none"
                              />
                            </div>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveInlineRateEdit(item)}
                            className="flex min-h-[42px] flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#15803D] px-3 text-xs font-semibold text-white hover:bg-[#166534]"
                          >
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            <span>दर सेव्ह करा</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setInlineRateId(null)}
                            className="min-h-[42px] shrink-0 whitespace-nowrap rounded-xl border border-[#E6E2DA] px-3.5 text-xs font-medium text-[#57534E]"
                          >
                            रद्द
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        {item.pricingMode === 'single' ? (
                          <div>
                            <div className="text-[11px] text-[#78716C]">फिक्स दर (प्रति नग)</div>
                            <div className="font-mono text-base font-bold tabular-nums text-[#1C1917]">
                              {formatCurrency(item.singlePrice)}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-5">
                            <div>
                              <div className="text-[11px] text-[#78716C]">हाफ</div>
                              <div className="font-mono text-base font-bold tabular-nums text-[#1C1917]">
                                {formatCurrency(item.halfPrice)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-[#78716C]">फुल</div>
                              <div className="font-mono text-base font-bold tabular-nums text-[#1C1917]">
                                {formatCurrency(item.fullPrice)}
                              </div>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => startInlineRateEdit(item)}
                          className="min-h-[40px] shrink-0 whitespace-nowrap rounded-lg border border-[#D95D1E]/30 bg-[#FFF7F2] px-3 text-xs font-semibold text-[#B8470E] hover:bg-[#D95D1E]/15"
                        >
                          दर फिक्स करा
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFECE6] pt-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
                  >
                    <Edit3 className="h-3.5 w-3.5 shrink-0" />
                    <span>संपूर्ण बदल / फोटो</span>
                  </button>

                  {confirmDeleteId === item.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteItem(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[44px] whitespace-nowrap rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        हटवा
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#E6E2DA] px-2.5 text-xs font-medium text-[#57534E]"
                      >
                        नको
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6E2DA] text-[#78716C] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      aria-label={`${item.name} हटवा`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? 'आयटम संपादित करा' : 'नवीन आयटम जोडा'}
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E6E2DA] bg-white shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E2DA] px-5 py-4">
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                {editingItem ? `${editingItem.name} — संपादित करा` : 'नवीन आयटम जोडा'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4]"
                aria-label="बंद करा"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {/* Photo Upload Preview */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  पदार्थाचा फोटो
                </label>
                <div className="overflow-hidden rounded-xl border border-[#E6E2DA] bg-[#F8F7F4]">
                  <ItemThumbnail name={name || 'नवीन पदार्थ'} imageUrl={imageUrl} className="h-40 w-full" />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-white px-3.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F8F7F4]"
                  >
                    <Camera className="h-4 w-4 shrink-0 text-[#D95D1E]" />
                    <span>{uploading ? 'प्रक्रिया सुरू...' : 'फोटो निवडा / कॅमेरा'}</span>
                  </button>

                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl border border-[#E6E2DA] px-3 text-xs font-medium text-[#57534E] hover:bg-red-50 hover:text-red-700"
                    >
                      <Upload className="h-3.5 w-3.5 shrink-0 rotate-180" />
                      <span>फोटो काढा</span>
                    </button>
                  )}
                </div>
                {photoError && <p className="mt-1 text-xs text-red-600">{photoError}</p>}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  पदार्थाचे नाव
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="उदा. वडापाव, पाण्याची बाटली, रगडा पॅटीस"
                  className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  श्रेणी
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] whitespace-nowrap rounded-xl border px-2 text-xs font-semibold transition-colors ${
                        category === cat
                          ? 'border-[#D95D1E] bg-[#D95D1E]/10 text-[#B8470E]'
                          : 'border-[#E6E2DA] bg-[#F8F7F4] text-[#57534E]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pricing Type Selector */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  दराचा प्रकार (Pricing Type)
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPricingMode('single')}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-center text-xs font-semibold leading-snug transition-colors ${
                      pricingMode === 'single'
                        ? 'border-[#D95D1E] bg-[#D95D1E]/10 text-[#B8470E]'
                        : 'border-[#E6E2DA] bg-[#F8F7F4] text-[#57534E]'
                    }`}
                  >
                    एकच दर (हाफ-फुल नाही)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPricingMode('half_full')}
                    className={`min-h-[46px] rounded-xl border px-3 py-2 text-center text-xs font-semibold leading-snug transition-colors ${
                      pricingMode === 'half_full'
                        ? 'border-[#D95D1E] bg-[#D95D1E]/10 text-[#B8470E]'
                        : 'border-[#E6E2DA] bg-[#F8F7F4] text-[#57534E]'
                    }`}
                  >
                    हाफ व फुल दोन्ही दर
                  </button>
                </div>
              </div>

              {pricingMode === 'single' ? (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                    फिक्स किंमत / दर (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={singlePrice}
                    onChange={(e) => setSinglePrice(e.target.value)}
                    placeholder="20"
                    className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 font-mono text-sm tabular-nums text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                      हाफ किंमत (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={halfPrice}
                      onChange={(e) => setHalfPrice(e.target.value)}
                      placeholder="30"
                      className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 font-mono text-sm tabular-nums text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                      फुल किंमत (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={fullPrice}
                      onChange={(e) => setFullPrice(e.target.value)}
                      placeholder="50"
                      className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 font-mono text-sm tabular-nums text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-4 py-2">
                <span className="text-sm font-medium text-[#1C1917]">
                  बिलिंगसाठी मेनूत उपलब्ध ठेवा
                </span>
                <input
                  type="checkbox"
                  checked={available}
                  onChange={(e) => setAvailable(e.target.checked)}
                  className="h-5 w-5 accent-[#D95D1E]"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#E6E2DA] px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F8F7F4]"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] whitespace-nowrap rounded-xl bg-[#D95D1E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B8470E]"
                >
                  {editingItem ? 'बदल सेव्ह करा' : 'आयटम जोडा'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
