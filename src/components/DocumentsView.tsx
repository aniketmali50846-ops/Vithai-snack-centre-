import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Cloud,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BusinessDocument, DocumentCategory } from '../types/pos';
import { formatShortDate } from '../utils/formatters';
import { compressImageFile } from '../utils/imageUtils';

interface DocumentsViewProps {
  documents: BusinessDocument[];
  isCloudSynced: boolean;
  onSignIn: () => void;
  onAddDocument: (doc: Omit<BusinessDocument, 'id' | 'createdAt'>) => Promise<unknown>;
  onUpdateDocument: (id: string, patch: Partial<BusinessDocument>) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
}

const DOC_CATEGORIES: DocumentCategory[] = [
  'परवाना (License)',
  'ओळखपत्र (ID)',
  'करार / बिल',
  'इतर दस्तऐवज',
];

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  isCloudSynced,
  onSignIn,
  onAddDocument,
  onUpdateDocument,
  onDeleteDocument,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'सर्व' | DocumentCategory>('सर्व');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<BusinessDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<BusinessDocument | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('परवाना (License)');
  const [docNumber, setDocNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [fileError, setFileError] = useState('');
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (catFilter !== 'सर्व' && d.category !== catFilter) return false;
      if (q) {
        const hit =
          d.title.toLowerCase().includes(q) ||
          d.docNumber.toLowerCase().includes(q) ||
          d.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [documents, catFilter, search]);

  const openAddModal = () => {
    setEditingDoc(null);
    setTitle('');
    setCategory('परवाना (License)');
    setDocNumber('');
    setExpiryDate('');
    setNotes('');
    setFileName('');
    setMimeType('');
    setFileDataUrl('');
    setFileError('');
    setModalOpen(true);
  };

  const openEditModal = (d: BusinessDocument) => {
    setEditingDoc(d);
    setTitle(d.title);
    setCategory(d.category);
    setDocNumber(d.docNumber);
    setExpiryDate(d.expiryDate);
    setNotes(d.notes);
    setFileName(d.fileName);
    setMimeType(d.mimeType);
    setFileDataUrl(d.fileDataUrl);
    setFileError('');
    setModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError('');

    try {
      if (file.type.startsWith('image/')) {
        const compressed = await compressImageFile(file, 960, 960);
        if (compressed.length > 640000) {
          setFileError('फोटो फाईल खूप मोठी आहे. कृपया लहान फोटो निवडा.');
          return;
        }
        setFileDataUrl(compressed);
        setFileName(file.name);
        setMimeType('image/jpeg');
      } else if (file.type === 'application/pdf') {
        if (file.size > 450 * 1024) {
          setFileError('PDF फाईल 450 KB पेक्षा लहान असावी (किंवा डॉक्युमेंटचा फोटो काढा).');
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('फाईल वाचता आली नाही.'));
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        setFileDataUrl(dataUrl);
        setFileName(file.name);
        setMimeType('application/pdf');
      } else {
        setFileError('कृपया फक्त फोटो (JPG/PNG) किंवा लहान PDF निवडा.');
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'फाईल जोडता आली नाही.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        docNumber: docNumber.trim(),
        expiryDate: expiryDate.trim(),
        notes: notes.trim(),
        fileName,
        mimeType,
        fileDataUrl,
      };
      if (editingDoc) {
        await onUpdateDocument(editingDoc.id, payload);
      } else {
        await onAddDocument(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = (d: BusinessDocument) => {
    if (!d.fileDataUrl) return;
    const a = document.createElement('a');
    a.href = d.fileDataUrl;
    a.download = d.fileName || `${d.title}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C1917]">
            बिझनेस कागदपत्रे (Documents Vault)
          </h1>
          <p className="mt-0.5 text-sm text-[#57534E]">
            FSSAI परवाना, शॉप अ‍ॅक्ट, भाडे करार, पॅन/आधार व इतर कागदपत्रे सुरक्षित सेव्ह करा
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#D95D1E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B8470E]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>नवीन दस्तऐवज जोडा</span>
        </button>
      </div>

      {/* Cloud Sync Nudge if not signed in */}
      {!isCloudSynced && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#D95D1E]/30 bg-[#FFF7F2] px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <Cloud className="h-5 w-5 shrink-0 text-[#D95D1E]" />
            <p className="text-xs leading-relaxed text-[#1C1917]">
              हे कागदपत्रे व सर्व बिले कोणत्याही मोबाईल किंवा लॅपटॉपवर उघडण्यासाठी Google खात्याने Firebase सिंक सुरू करा.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] w-full shrink-0 whitespace-nowrap rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#292524] sm:w-auto"
          >
            Google ने सिंक करा
          </button>
        </div>
      )}

      {/* Search & Category Tabs */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="कागदपत्राचे नाव किंवा क्रमांक शोधा..."
            className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-white pr-4 pl-10 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D95D1E] focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-[#E6E2DA] bg-white p-1">
          {(['सर्व', ...DOC_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                catFilter === cat
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:bg-[#F8F7F4] hover:text-[#1C1917]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Documents List */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2DA] bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8F7F4] text-[#78716C]">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-base font-semibold text-[#1C1917]">
            अद्याप कोणतेही कागदपत्र सेव्ह केलेले नाही
          </h3>
          <p className="mt-1 text-sm text-[#57534E]">
            FSSAI लायसन्स, शॉप अ‍ॅक्ट, आधार/पॅन किंवा भाडे करार फोटोसह सेव्ह करा.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 min-h-[44px] rounded-xl bg-[#D95D1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B8470E]"
          >
            पहिले दस्तऐवज जोडा
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDocs.map((d) => (
            <div
              key={d.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white"
            >
              {/* Thumbnail */}
              <div className="relative h-40 w-full bg-[#F8F7F4]">
                {d.fileDataUrl && d.mimeType.startsWith('image/') ? (
                  <img
                    src={d.fileDataUrl}
                    alt={d.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-[#78716C]">
                    <FileText className="h-10 w-10 text-[#D95D1E]" />
                    <span className="mt-1.5 max-w-[85%] truncate text-xs font-medium">
                      {d.fileName || 'दस्तऐवज नोंद'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#1C1917]">
                    {d.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#78716C]">
                    {d.category} · {formatShortDate(d.createdAt)}
                  </p>

                  {d.docNumber && (
                    <div className="mt-2.5 text-xs text-[#57534E]">
                      क्रमांक:{' '}
                      <span className="font-mono font-semibold text-[#1C1917]">
                        {d.docNumber}
                      </span>
                    </div>
                  )}
                  {d.expiryDate && (
                    <div className="mt-1 text-xs text-[#57534E]">
                      मुदत तारीख:{' '}
                      <span className="font-mono font-semibold text-[#B8470E]">
                        {d.expiryDate}
                      </span>
                    </div>
                  )}
                  {d.notes && (
                    <p className="mt-2 line-clamp-2 text-xs text-[#57534E]">{d.notes}</p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFECE6] pt-3">
                  {d.fileDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(d)}
                      className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#EFECE6]"
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" />
                      <span>पहा</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditModal(d)}
                    className="flex min-h-[44px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#E6E2DA] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#F8F7F4]"
                  >
                    <Edit3 className="h-3.5 w-3.5 shrink-0" />
                    <span>बदल</span>
                  </button>

                  {confirmDeleteId === d.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDocument(d.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[44px] whitespace-nowrap rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
                      >
                        हटवा
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] whitespace-nowrap rounded-xl border border-[#E6E2DA] px-2.5 text-xs text-[#57534E]"
                      >
                        नको
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(d.id)}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6E2DA] text-[#78716C] hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      aria-label={`${d.title} हटवा`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="दस्तऐवज माहिती"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E6E2DA] bg-white shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E2DA] px-5 py-4">
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                {editingDoc ? 'दस्तऐवज संपादित करा' : 'नवीन बिझनेस दस्तऐवज जोडा'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  दस्तऐवजाचे नाव
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="उदा. FSSAI फूड लायसन्स, शॉप अ‍ॅक्ट, भाडे करार"
                  maxLength={120}
                  className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  प्रकार
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DOC_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                    नोंदणी / प्रमाणपत्र क्र.
                  </label>
                  <input
                    type="text"
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    placeholder="उदा. MH-123456"
                    maxLength={80}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 font-mono text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                    मुदत / नूतनीकरण तारीख
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] px-3.5 font-mono text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  दस्तऐवज फोटो किंवा PDF अपलोड करा
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] bg-white px-3.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F8F7F4]"
                  >
                    <Camera className="h-4 w-4 shrink-0 text-[#D95D1E]" />
                    <span>{fileDataUrl ? 'फाईल बदला' : 'फोटो / PDF निवडा'}</span>
                  </button>
                  {fileName && (
                    <span className="max-w-[200px] truncate text-xs text-[#57534E]">
                      {fileName}
                    </span>
                  )}
                </div>
                {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#57534E]">
                  टीप / माहिती (पर्यायी)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="उदा. नूतनीकरण तपशील किंवा महत्त्वाची टीप..."
                  className="w-full rounded-xl border border-[#E6E2DA] bg-[#F8F7F4] p-3 text-sm text-[#1C1917] focus:border-[#D95D1E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-[#E6E2DA] px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F8F7F4]"
                >
                  रद्द करा
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-[#D95D1E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B8470E] disabled:opacity-50"
                >
                  {saving ? 'सेव्ह होत आहे...' : 'सेव्ह करा'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={previewDoc.title}
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2DA] px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-base font-semibold text-[#1C1917]">
                  {previewDoc.title}
                </h3>
                {previewDoc.docNumber && (
                  <p className="font-mono text-xs text-[#57534E]">
                    क्र.: {previewDoc.docNumber}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6E2DA] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#F8F7F4]"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>डाउनलोड</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F8F7F4]"
                  aria-label="बंद करा"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#F8F7F4] p-4">
              {previewDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewDoc.fileDataUrl}
                  alt={previewDoc.title}
                  className="mx-auto max-h-[70vh] rounded-xl object-contain"
                />
              ) : (
                <iframe
                  src={previewDoc.fileDataUrl}
                  title={previewDoc.title}
                  className="h-[68vh] w-full rounded-xl border border-[#E6E2DA] bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
