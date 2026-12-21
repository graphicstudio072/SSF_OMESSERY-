import React, { useState, useEffect, useRef } from 'react';
import { apiUpdateCandidate, apiGetUnits, apiGetRoles } from '../utils/api';
import { compressImageFile } from '../utils/imageCompress';
import { useSettings } from '../context/SettingsContext';
import {
  X,
  Save,
  Loader2,
  User,
  Phone,
  Building2,
  Briefcase,
  Camera,
  Trash2,
  AlertCircle,
} from 'lucide-react';

const DEFAULT_ROLES = [
  'President',
  'General Secretary',
  'Executive Secretary',
  'Executive',
  'Health & fitness',
  'HSS',
  'Campus',
  'Da-wa',
  'കലാലയം',
  'QD',
  'GD',
  "Let's Smile",
  'Wefi',
  'Smart Core',
  'Public Relation',
  'Secretariat Member',
];

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

export default function EditCandidateModal({ candidate, isOpen, onClose, onSaved }) {
  const { resolveImageUrl } = useSettings();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [unit, setUnit] = useState('');
  const [role, setRole] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [customFields, setCustomFields] = useState({});
  const [sectors, setSectors] = useState([]);
  const [roles, setRoles] = useState(DEFAULT_ROLES);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const photoInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !candidate) return;
    setName(candidate.name || '');
    setPhone(candidate.phone || '');
    setUnit(candidate.unit || 'Division');
    setRole(candidate.role || '');
    setPhotoUrl(candidate.photoUrl || '');
    setCustomFields(
      candidate.customFields && typeof candidate.customFields === 'object'
        ? { ...candidate.customFields }
        : {}
    );
    setError('');
  }, [isOpen, candidate]);

  useEffect(() => {
    if (!isOpen) return;
    apiGetUnits()
      .then((res) => {
        if (res.success && Array.isArray(res.units)) {
          setSectors(res.units);
        }
      })
      .catch(() => {});

    apiGetRoles()
      .then((res) => {
        if (res.success && Array.isArray(res.roles) && res.roles.length > 0) {
          setRoles([...new Set([...DEFAULT_ROLES, ...res.roles])]);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen || !candidate) return null;

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setError('');
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 720,
        maxHeight: 720,
        quality: 0.82,
        preferWebP: true,
      });
      const dataUrl = await fileToDataUrl(compressed);
      if (dataUrl.length > 2.8 * 1024 * 1024) {
        setError('Image is too large even after compression. Please pick a smaller image.');
        return;
      }
      setPhotoUrl(dataUrl);
    } catch (err) {
      setError(err.message || 'Failed to process photo.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Full Name is required.');
      return;
    }

    const cleanedPhone = phone.replace(/\D/g, '');
    if (cleanedPhone && cleanedPhone.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiUpdateCandidate(candidate._id, {
        name: trimmedName,
        phone: cleanedPhone,
        unit: unit.trim() || 'Division',
        role: role.trim(),
        photoUrl,
        customFields,
      });
      if (res.success && res.candidate) {
        onSaved(res.candidate);
      } else {
        setError(res.message || 'Failed to update candidate.');
      }
    } catch (err) {
      setError(err.message || 'Server error updating candidate.');
    } finally {
      setSaving(false);
    }
  };

  // Ensure current sector/unit & role always appear in dropdown options
  const sectorOptions = [...new Set(['Division', ...sectors.map((s) => s.name), ...(unit ? [unit] : [])])];
  const roleOptions = [...new Set([...roles, ...(role ? [role] : [])])];
  const customKeys = Object.keys(customFields);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Edit Candidate"
    >
      <div
        className="relative bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-purple-100 my-auto max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-100">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Edit Candidate</h3>
            <p className="text-xs font-mono text-gray-500">{candidate.ticketId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Photo Upload / Replace */}
          <div className="flex items-center gap-4 p-3 rounded-2xl bg-gray-50 border border-gray-200">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-white border border-gray-200 flex items-center justify-center flex-shrink-0">
              {photoUrl ? (
                <img
                  src={resolveImageUrl(photoUrl)}
                  alt={name || 'Candidate'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 text-gray-400" />
              )}
            </div>
            <div className="space-y-1.5 min-w-0 flex-1">
              <p className="text-xs font-bold text-gray-800">Personal Photo</p>
              <input
                type="file"
                ref={photoInputRef}
                onChange={handlePhotoSelect}
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-[11px] font-semibold"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{photoUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
              />
            </div>
          </div>

          {/* Mobile Number */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Mobile Number</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                maxLength={10}
                inputMode="numeric"
                placeholder="10-digit mobile number"
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
              />
            </div>
          </div>

          {/* Sector / Division & Role */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Sector / Division
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
                >
                  {sectorOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Role</label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
                >
                  <option value="">— No Role —</option>
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Unit (explicitly editable alongside customFields) */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Unit (Optional)
            </label>
            <input
              type="text"
              value={customFields.unit ?? customFields.Unit ?? ''}
              onChange={(e) =>
                setCustomFields((prev) => ({
                  ...prev,
                  unit: e.target.value,
                }))
              }
              placeholder="Optional unit name"
              className="w-full px-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
            />
          </div>

          {/* Other Dynamic Custom Fields */}
          {customKeys
            .filter((k) => k !== 'unit' && k !== 'Unit')
            .map((key) => {
              const val = customFields[key];
              const displayVal = Array.isArray(val) ? val.join(', ') : val ?? '';
              return (
                <div key={key}>
                  <label className="block text-xs font-bold text-gray-700 mb-1 capitalize">
                    {key.replace(/[_-]+/g, ' ')}
                  </label>
                  <input
                    type="text"
                    value={displayVal}
                    onChange={(e) =>
                      setCustomFields((prev) => ({
                        ...prev,
                        [key]: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
                  />
                </div>
              );
            })}

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 px-4 rounded-xl text-sm font-bold bg-gradient-to-r from-violet-700 to-fuchsia-600 hover:from-violet-800 hover:to-fuchsia-700 text-white shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
