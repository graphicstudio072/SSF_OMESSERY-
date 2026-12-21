import React, { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import TicketModal from '../components/TicketModal';
import VisualFormLayout from '../components/VisualFormLayout';
import PhotoCropModal from '../components/PhotoCropModal';
import DivisionTitle from '../components/DivisionTitle';
import { useSettings } from '../context/SettingsContext';
import {
  apiGetUnits,
  apiGetActiveForm,
  apiGetPublicEvent,
  apiRegisterCandidate,
  apiGetCandidateByTicket,
} from '../utils/api';
import {
  User,
  Phone,
  Building,
  Briefcase,
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  Search,
  Ticket,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ChevronRight,
  ArrowDown,
  Check,
  Plus,
  Camera,
  Trash2,
  RefreshCw,
} from 'lucide-react';

const ROLES = [
  'President',
  'General Secretary',
  'Executive Secretary',
  'Executive',
  'QD',
  'GD',
  "Let's Smile",
  'Wefi',
  'Smart Core',
  'Public Relation',
  'Secretariat Member',
];

const FALLBACK_FIELDS = [
  { id: 'name', label: 'Full Name', type: 'text', placeholder: 'e.g. Mohammed Fayis', required: true, enabled: true, options: [], isSystem: true },
  { id: 'phone', label: 'Mobile Number', type: 'phone', placeholder: '10-digit mobile number', required: true, enabled: true, options: [], isSystem: true },
  { id: 'unit', label: 'SECTOR', type: 'sector', placeholder: 'Select your SECTOR', required: true, enabled: true, options: [], isSystem: true },
  { id: 'role', label: 'Role', type: 'select', placeholder: '— Select Your Role —', required: true, enabled: true, options: ROLES, isSystem: true },
];

export default function RegisterPage() {
  const {
    settings,
    isLoading: settingsLoading,
    isDBConnected,
    error: settingsError,
    retryFetch,
    resolveImageUrl,
  } = useSettings();
  const { slug: paramSlug } = useParams();
  const [searchParams] = useSearchParams();
  const eventSlug = paramSlug || searchParams.get('event') || '';

  const [units, setUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(true);

  const [activeEvent, setActiveEvent] = useState(null);
  const [eventError, setEventError] = useState('');
  const [formFields, setFormFields] = useState(FALLBACK_FIELDS);
  const [formDesign, setFormDesign] = useState(null);
  const [loadingForm, setLoadingForm] = useState(true);

  const [registrationScope, setRegistrationScope] = useState('sector');
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    unit: '',
    role: '',
  });
  const [customValues, setCustomValues] = useState({});
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [pendingCropSrc, setPendingCropSrc] = useState('');
  const photoInputRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const [ticketModalData, setTicketModalData] = useState(null);
  const [isNewRegistration, setIsNewRegistration] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const registrationFormRef = useRef(null);
  const ticketLookupRef = useRef(null);

  const scrollToRegistrationForm = () => {
    registrationFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToLookup = () => {
    ticketLookupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const loadUnits = async () => {
      try {
        const res = await apiGetUnits();
        if (res.success && res.units) {
          setUnits(res.units);
          if (res.units.length > 0 && !formData.unit) {
            setFormData((prev) => ({ ...prev, unit: res.units[0].name }));
          }
        }
      } catch (err) {
        console.warn('Failed to load sectors:', err);
      } finally {
        setLoadingUnits(false);
      }
    };
    loadUnits();
  }, []);

  useEffect(() => {
    const loadFormAndEvent = async () => {
      setLoadingForm(true);
      setEventError('');
      setActiveEvent(null);

      try {
        if (eventSlug) {
          const res = await apiGetPublicEvent(eventSlug);
          if (res.success) {
            setActiveEvent(res.event);
            if (res.form?.fields?.length > 0) {
              setFormFields(res.form.fields);
            }
            setFormDesign(res.form?.design || null);
          }
        } else {
          const res = await apiGetActiveForm();
          if (res.success && res.form?.fields?.length > 0) {
            setFormFields(res.form.fields);
            setFormDesign(res.form?.design || null);
          }
        }
      } catch (err) {
        if (eventSlug) {
          setEventError(err.message || 'This event registration link is invalid or closed.');
        }
      } finally {
        setLoadingForm(false);
      }
    };

    loadFormAndEvent();
  }, [eventSlug]);

  const handleSystemChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFormError('');
  };

  const handleCustomChange = (fieldId, value) => {
    setCustomValues((prev) => ({ ...prev, [fieldId]: value }));
    setFormError('');
  };

  const handleCheckboxToggle = (fieldId, option) => {
    setCustomValues((prev) => {
      const current = Array.isArray(prev[fieldId]) ? prev[fieldId] : [];
      const exists = current.includes(option);
      const next = exists ? current.filter((item) => item !== option) : [...current, option];
      return { ...prev, [fieldId]: next };
    });
    setFormError('');
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      setFormError('Only JPG, JPEG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Image file is too large. Please select a photo under 10MB.');
      return;
    }

    setFormError('');
    setPhotoProcessing(true);
    const reader = new FileReader();
    reader.onload = () => {
      setPendingCropSrc(String(reader.result || ''));
      setPhotoProcessing(false);
    };
    reader.onerror = () => {
      setFormError('Failed to read selected photo.');
      setPhotoProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    const enabledFields = formFields.filter((f) => f.enabled);

    for (const field of enabledFields) {
      if (field.id === 'name') {
        if (field.required && !formData.name.trim()) {
          setFormError(`Please enter your ${field.label}`);
          return;
        }
      } else if (field.id === 'phone') {
        const clean = formData.phone.replace(/\D/g, '');
        if (field.required && clean.length < 10) {
          setFormError(`Please enter a valid 10-digit ${field.label}`);
          return;
        }
        if (formData.phone.trim() && clean.length < 10) {
          setFormError('Please enter a valid 10-digit mobile number');
          return;
        }
      } else if (field.id === 'unit') {
        if (field.required && registrationScope === 'sector' && !formData.unit) {
          setFormError(`Please select your ${field.label}`);
          return;
        }
      } else if (field.id === 'role') {
        if (field.required && !formData.role) {
          setFormError(`Please select your ${field.label}`);
          return;
        }
      } else {
        const val = customValues[field.id];
        const isEmpty =
          val === undefined ||
          val === null ||
          (Array.isArray(val) ? val.length === 0 : String(val).trim() === '');
        if (field.required && isEmpty) {
          setFormError(`${field.label} is required`);
          return;
        }
      }
    }

    const cleanPhone = formData.phone.replace(/\D/g, '');
    const submittedUnit = registrationScope === 'division' ? 'Division' : formData.unit || 'General';

    setSubmitting(true);

    try {
      const res = await apiRegisterCandidate({
        name: formData.name.trim(),
        phone: cleanPhone,
        unit: submittedUnit,
        role: formData.role,
        eventId: activeEvent?._id || undefined,
        eventSlug: activeEvent?.slug || undefined,
        photoUrl: photoUrl || '',
        customFields: customValues,
      });

      if (res.success && res.candidate) {
        setIsNewRegistration(!res.alreadyRegistered);
        setTicketModalData(res.candidate);

        if (res.alreadyRegistered) {
          setFormSuccess('You are already registered! Here is your official entry ticket.');
        } else {
          setFormSuccess('Registration successful! Your ticket has been generated.');
          setFormData((prev) => ({ ...prev, name: '', phone: '', role: '' }));
          setCustomValues({});
          setPhotoUrl('');
        }
      } else {
        setFormError(res.message || 'Registration failed. Please try again.');
      }
    } catch (err) {
      setFormError(err.message || 'Server connection error during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSearchTicket = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearching(true);
    setSearchError('');

    try {
      const res = await apiGetCandidateByTicket(searchQuery.trim());
      if (res.success && res.candidate) {
        setIsNewRegistration(false);
        setTicketModalData(res.candidate);
        setSearchQuery('');
      } else {
        setSearchError('No ticket found for this ID.');
      }
    } catch (err) {
      setSearchError(err.message || 'Ticket not found. Please verify details.');
    } finally {
      setSearching(false);
    }
  };

  const isVisualMode = formDesign?.mode === 'visual';
  const cardStyle = formDesign?.cardStyle || {};

  // Gate rendering until MongoDB settings & form data have resolved (no default headings/taglines during cold start)
  if (settingsLoading || loadingForm) {
    return (
      <div className="min-h-screen nexus-page-bg flex items-center justify-center">
        <div
          aria-label="Loading"
          className="w-8 h-8 rounded-full border-2 border-white/20 border-t-pink-400 animate-spin"
        />
      </div>
    );
  }

  if (!isDBConnected) {
    return (
      <div className="min-h-screen nexus-page-bg flex items-center justify-center p-4">
        <div className="nexus-glass-card rounded-3xl p-6 max-w-sm w-full text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-pink-300 mx-auto" />
          <p className="text-xs text-purple-100/90">
            {settingsError || 'Connection timed out while connecting to the database.'}
          </p>
          <button
            type="button"
            onClick={retryFetch}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-bold shadow-md hover:from-pink-600 hover:to-purple-700 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const heroTitle = activeEvent?.title || settings.eventName || 'NEXUS';
  const heroSubtitle = activeEvent?.description || settings.eventTheme || '"The Leaders Lab"';
  const heroDate = activeEvent?.eventDate || settings.eventDate || 'Friday, 25 December 2026';
  const heroTime = activeEvent?.eventTime || settings.eventTime || '07:00 PM - 10:00 PM';
  const heroVenue = (activeEvent?.venue || settings.venue || 'Kaniyarkandam').split(',')[0];

  const inputBaseClass = isVisualMode
    ? 'w-full px-4 py-3 bg-gray-50/70 border border-gray-200 rounded-2xl text-sm text-gray-900 focus:bg-white focus:ring-4 focus:ring-emerald-100 focus:border-emerald-600 outline-none transition-all'
    : 'w-full px-4 py-3 bg-white/10 border border-white/20 rounded-2xl text-sm text-white placeholder-purple-200/60 focus:bg-white/15 focus:ring-4 focus:ring-pink-500/25 focus:border-pink-400 outline-none transition-all backdrop-blur-md';

  const labelBaseClass = isVisualMode
    ? 'block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5'
    : 'block text-xs font-bold text-purple-100 uppercase tracking-wider mb-1.5';

  const renderField = (field) => {
    if (!field.enabled) return null;

    if (field.type === 'sector' || field.id === 'unit') {
      return (
        <div key={field.id} className="space-y-3">
          <div>
            <label className={labelBaseClass}>
              Category {field.required && <span className="text-pink-400">*</span>}
            </label>
            <div
              className={`grid grid-cols-2 gap-2 p-1 rounded-2xl border ${
                isVisualMode ? 'bg-gray-100 border-gray-200' : 'bg-white/10 border-white/20'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setRegistrationScope('sector');
                  setFormData((prev) => ({
                    ...prev,
                    unit: prev.unit && prev.unit !== 'Division' ? prev.unit : (units[0]?.name || ''),
                  }));
                  setFormError('');
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all touch-manipulation ${
                  registrationScope === 'sector'
                    ? isVisualMode
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/25'
                    : isVisualMode
                    ? 'text-gray-600 hover:text-gray-900'
                    : 'text-purple-100/80 hover:text-white'
                }`}
              >
                Sector
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegistrationScope('division');
                  setFormData((prev) => ({ ...prev, unit: 'Division' }));
                  setFormError('');
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all touch-manipulation ${
                  registrationScope === 'division'
                    ? isVisualMode
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/25'
                    : isVisualMode
                    ? 'text-gray-600 hover:text-gray-900'
                    : 'text-purple-100/80 hover:text-white'
                }`}
              >
                Division
              </button>
            </div>
          </div>

          {registrationScope === 'sector' ? (
            <div>
              <label className={labelBaseClass}>
                {field.label || 'SECTOR'} {field.required && <span className="text-pink-400">*</span>}
              </label>
              <div className="relative">
                <Building
                  className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                    isVisualMode ? 'text-gray-400' : 'text-pink-300'
                  }`}
                />
                <select
                  name="unit"
                  required={field.required}
                  value={formData.unit}
                  onChange={handleSystemChange}
                  disabled={loadingUnits}
                  className={`${inputBaseClass} pl-10 appearance-none cursor-pointer ${
                    !isVisualMode ? '[&>option]:bg-[#2a0845] [&>option]:text-white' : ''
                  }`}
                >
                  <option value="">
                    {loadingUnits ? 'Loading sectors...' : '— Select Your SECTOR —'}
                  </option>
                  {units.map((u) => (
                    <option key={u._id} value={u.name}>
                      {u.name} {u.code ? `(${u.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div
              className={`p-3 rounded-2xl border text-xs font-medium flex items-center space-x-2 ${
                isVisualMode
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-white/10 border-cyan-300/30 text-cyan-100'
              }`}
            >
              <Building className={`w-4 h-4 flex-shrink-0 ${isVisualMode ? 'text-emerald-700' : 'text-cyan-300'}`} />
              <span>Registering directly under Division level (no specific sector required).</span>
            </div>
          )}
        </div>
      );
    }

    if (field.id === 'name') {
      return (
        <div key={field.id}>
          <label className={labelBaseClass}>
            {field.label} {field.required && <span className="text-pink-400">*</span>}
          </label>
          <div className="relative">
            <User
              className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isVisualMode ? 'text-gray-400' : 'text-pink-300'
              }`}
            />
            <input
              type="text"
              name="name"
              required={field.required}
              value={formData.name}
              onChange={handleSystemChange}
              placeholder={field.placeholder || 'e.g. Mohammed Fayis'}
              className={`${inputBaseClass} pl-10`}
            />
          </div>
        </div>
      );
    }

    if (field.id === 'phone') {
      return (
        <div key={field.id}>
          <label className={labelBaseClass}>
            {field.label} {field.required && <span className="text-pink-400">*</span>}
          </label>
          <div className="relative">
            <Phone
              className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isVisualMode ? 'text-gray-400' : 'text-pink-300'
              }`}
            />
            <input
              type="tel"
              name="phone"
              required={field.required}
              value={formData.phone}
              onChange={handleSystemChange}
              placeholder={field.placeholder || '10-digit mobile number'}
              maxLength={10}
              inputMode="numeric"
              className={`${inputBaseClass} pl-10`}
            />
          </div>
          <span className={`text-[11px] mt-1 block ${isVisualMode ? 'text-gray-400' : 'text-purple-200/70'}`}>
            Your unique ticket ID &amp; QR code will be linked to this number.
          </span>
        </div>
      );
    }

    if (field.id === 'role') {
      const baseOptions = field.options?.length > 0 ? field.options : ROLES;
      const options =
        registrationScope === 'division' && !baseOptions.includes('Executive')
          ? ['Executive', ...baseOptions]
          : baseOptions;
      return (
        <div key={field.id}>
          <label className={labelBaseClass}>
            {field.label} {field.required && <span className="text-pink-400">*</span>}
          </label>
          <div className="relative">
            <Briefcase
              className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isVisualMode ? 'text-gray-400' : 'text-pink-300'
              }`}
            />
            <select
              name="role"
              required={field.required}
              value={formData.role}
              onChange={handleSystemChange}
              className={`${inputBaseClass} pl-10 appearance-none cursor-pointer ${
                !isVisualMode ? '[&>option]:bg-[#2a0845] [&>option]:text-white' : ''
              }`}
            >
              <option value="">{field.placeholder || '— Select Your Role —'}</option>
              {options.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>
      );
    }

    const val = customValues[field.id] ?? '';

    return (
      <div key={field.id}>
        <label className={labelBaseClass}>
          {field.label} {field.required && <span className="text-pink-400">*</span>}
        </label>

        {field.type === 'textarea' ? (
          <textarea
            rows={3}
            required={field.required}
            value={val}
            onChange={(e) => handleCustomChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            className={inputBaseClass}
          />
        ) : field.type === 'select' ? (
          <select
            required={field.required}
            value={val}
            onChange={(e) => handleCustomChange(field.id, e.target.value)}
            className={`${inputBaseClass} cursor-pointer ${
              !isVisualMode ? '[&>option]:bg-[#2a0845] [&>option]:text-white' : ''
            }`}
          >
            <option value="">{field.placeholder || `— Select ${field.label} —`}</option>
            {(field.options || []).map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        ) : field.type === 'radio' ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {(field.options || []).map((opt) => (
              <label
                key={opt}
                className={`inline-flex items-center space-x-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                  val === opt
                    ? isVisualMode
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : 'bg-pink-500/25 border-pink-400 text-white'
                    : isVisualMode
                    ? 'bg-gray-50/70 border-gray-200 text-gray-700 hover:bg-gray-100'
                    : 'bg-white/10 border-white/20 text-purple-100 hover:bg-white/15'
                }`}
              >
                <input
                  type="radio"
                  name={`custom_${field.id}`}
                  value={opt}
                  checked={val === opt}
                  onChange={() => handleCustomChange(field.id, opt)}
                  className="accent-pink-500"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        ) : field.type === 'checkbox' ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {(field.options || []).map((opt) => {
              const checked = Array.isArray(val) && val.includes(opt);
              return (
                <label
                  key={opt}
                  className={`inline-flex items-center space-x-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                    checked
                      ? isVisualMode
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                        : 'bg-pink-500/25 border-pink-400 text-white'
                      : isVisualMode
                      ? 'bg-gray-50/70 border-gray-200 text-gray-700 hover:bg-gray-100'
                      : 'bg-white/10 border-white/20 text-purple-100 hover:bg-white/15'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleCheckboxToggle(field.id, opt)}
                    className="accent-pink-500 rounded"
                  />
                  <span>{opt}</span>
                </label>
              );
            })}
          </div>
        ) : (
          <input
            type={field.type === 'phone' ? 'tel' : field.type}
            required={field.required}
            value={val}
            onChange={(e) => handleCustomChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            className={inputBaseClass}
          />
        )}
      </div>
    );
  };

  const renderTicketLookupAndGuidelines = (darkTheme = false) => (
    <div className="space-y-5">
      {/* Quick Ticket Lookup */}
      <div
        ref={ticketLookupRef}
        className={`rounded-3xl p-5 scroll-mt-24 ${
          darkTheme
            ? 'nexus-glass-card text-white'
            : 'bg-white shadow-soft border border-emerald-100 text-gray-900'
        }`}
      >
        <div className="flex items-center space-x-2.5 mb-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
              darkTheme
                ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-300/30'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            <Search className="w-4 h-4" />
          </div>
          <div>
            <h3 className={`font-bold text-sm ${darkTheme ? 'text-white' : 'text-gray-900'}`}>
              Already Registered?
            </h3>
            <p className={`text-[11px] ${darkTheme ? 'text-purple-200/80' : 'text-gray-500'}`}>
              Retrieve your pass anytime
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchTicket} className="space-y-2">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter Ticket ID or Mobile Number"
              className={`w-full pl-3.5 pr-16 py-3 text-xs rounded-xl outline-none transition-all ${
                darkTheme
                  ? 'bg-white/10 border border-white/20 text-white placeholder-purple-200/60 focus:bg-white/15 focus:border-cyan-300'
                  : 'bg-gray-50 border border-gray-200 text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-600'
              }`}
            />
            <button
              type="submit"
              disabled={searching || !searchQuery}
              className={`absolute right-1 top-1 bottom-1 px-3.5 rounded-lg text-xs font-semibold disabled:opacity-40 touch-manipulation transition-all ${
                darkTheme
                  ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white hover:from-pink-600 hover:to-purple-700'
                  : 'bg-emerald-800 text-white hover:bg-emerald-900'
              }`}
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Find'}
            </button>
          </div>
          {searchError && (
            <p className={`text-[11px] ${darkTheme ? 'text-pink-300' : 'text-red-600'}`}>{searchError}</p>
          )}
        </form>
      </div>

      {/* Guidelines */}
      <div
        className={`rounded-3xl p-5 ${
          darkTheme
            ? 'nexus-glass-card text-purple-100'
            : 'bg-emerald-50/90 border border-emerald-100/80 text-emerald-950/80'
        }`}
      >
        <h4
          className={`font-bold text-xs uppercase tracking-wider mb-2.5 ${
            darkTheme ? 'text-cyan-300' : 'text-emerald-900'
          }`}
        >
          Important Guidelines
        </h4>
        <ul className="space-y-2 text-xs">
          {[
            'One registration per mobile number is permitted.',
            'Download or screenshot your QR entry pass after registering.',
            'Present your pass at the entrance scanner counter for instant verification.',
          ].map((text, i) => (
            <li key={i} className="flex items-start">
              <Check className={`w-3.5 h-3.5 mr-2 flex-shrink-0 mt-0.5 ${darkTheme ? 'text-pink-400' : 'text-emerald-600'}`} />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const renderFormCardBody = (darkTheme = false) => (
    <>
      <div
        className={`flex items-center justify-between pb-4 border-b ${
          darkTheme ? 'border-white/15' : 'border-gray-100'
        }`}
      >
        <div>
          <span
            className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-widest block ${
              darkTheme ? 'text-pink-300' : 'text-emerald-700'
            }`}
          >
            {activeEvent ? activeEvent.title : 'Become Life • ജീവിതമാവുക'}
          </span>
          <h2
            style={isVisualMode && cardStyle.labelColor ? { color: cardStyle.labelColor } : undefined}
            className={`text-xl sm:text-2xl font-extrabold mt-0.5 ${
              darkTheme ? 'text-white' : 'text-gray-900'
            }`}
          >
            Delegate Registration
          </h2>
        </div>
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${
            darkTheme
              ? 'bg-gradient-to-br from-pink-500 to-fuchsia-600 text-white shadow-lg shadow-pink-500/40 ring-2 ring-pink-300/30'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          <Ticket className="w-5 h-5" />
        </div>
      </div>

      {eventError ? (
        <div className="mt-6 p-5 bg-red-500/15 border border-red-400/30 text-red-100 rounded-2xl text-sm flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-red-300 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-bold">Registration Unavailable</p>
            <p className="text-xs mt-1">{eventError}</p>
          </div>
        </div>
      ) : loadingForm ? (
        <div className="py-12 flex items-center justify-center text-xs text-purple-200 space-x-2">
          <Loader2 className="w-4 h-4 animate-spin text-pink-400" />
          <span>Loading registration form...</span>
        </div>
      ) : (
        <>
          {formSuccess && (
            <div
              className={`mt-4 p-3.5 rounded-2xl text-xs sm:text-sm flex items-start space-x-2 border ${
                darkTheme
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-100'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <CheckCircle2 className={`w-4 h-4 mt-0.5 flex-shrink-0 ${darkTheme ? 'text-emerald-300' : 'text-emerald-600'}`} />
              <span>{formSuccess}</span>
            </div>
          )}

          {formError && (
            <div
              className={`mt-4 p-3.5 rounded-2xl text-xs sm:text-sm flex items-start space-x-2 border ${
                darkTheme
                  ? 'bg-red-500/20 border-red-400/40 text-red-100'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <AlertCircle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${darkTheme ? 'text-red-300' : 'text-red-600'}`} />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="mt-5 space-y-4 text-left">
            {formFields.map((field) => renderField(field))}

            {/* Personal Photo Upload Field */}
            <div>
              <label className={labelBaseClass}>
                Upload Personal Photo (Passport size / Clear face)
              </label>
              <input
                ref={photoInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="hidden"
              />

              {photoUrl ? (
                <div
                  className={`flex items-center gap-4 p-3 rounded-2xl border ${
                    darkTheme
                      ? 'bg-white/10 border-white/20'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-white/30 bg-white/10 flex-shrink-0">
                    <img
                      src={photoUrl}
                      alt="Personal Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className={`text-xs font-semibold truncate ${darkTheme ? 'text-white' : 'text-gray-800'}`}>
                      Photo ready for entry pass
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        disabled={photoProcessing}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                          darkTheme
                            ? 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                            : 'bg-white hover:bg-gray-100 text-gray-800 border border-gray-300'
                        }`}
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Change</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoUrl('')}
                        className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                          darkTheme
                            ? 'bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-400/30'
                            : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={photoProcessing}
                  className={`w-full py-4 px-4 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center space-y-1.5 transition-all touch-manipulation ${
                    darkTheme
                      ? 'bg-white/5 hover:bg-white/10 border-white/25 text-purple-100'
                      : 'bg-gray-50/70 hover:bg-gray-100 border-gray-300 text-gray-600'
                  }`}
                >
                  {photoProcessing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-pink-400" />
                      <span className="text-xs font-semibold">Optimizing photo...</span>
                    </>
                  ) : (
                    <>
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          darkTheme ? 'bg-pink-500/20 text-pink-300' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        <Camera className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold">Tap to Upload Photo</span>
                      <span className={`text-[10px] ${darkTheme ? 'text-purple-200/70' : 'text-gray-400'}`}>
                        JPG, JPEG, PNG or WebP (auto-compressed)
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={
                isVisualMode && cardStyle.buttonBg
                  ? { backgroundColor: cardStyle.buttonBg, color: cardStyle.buttonText || '#FFFFFF' }
                  : undefined
              }
              className={`w-full mt-2 py-3.5 px-6 rounded-2xl font-bold text-sm sm:text-base active:scale-[0.99] transition-all flex items-center justify-center space-x-2 disabled:opacity-50 touch-manipulation ${
                darkTheme
                  ? 'bg-gradient-to-r from-pink-500 via-fuchsia-600 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white shadow-lg shadow-pink-500/35'
                  : 'bg-gradient-to-r from-emerald-800 to-emerald-700 hover:from-emerald-900 hover:to-emerald-800 text-white shadow-lg shadow-emerald-900/20'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Generating Entry Pass...</span>
                </>
              ) : (
                <>
                  <span>
                    {(isVisualMode && cardStyle.submitLabel) || 'Complete Registration & Get Ticket'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </>
      )}

      <div
        className={`mt-4 pt-4 border-t flex items-center justify-center space-x-2 text-xs ${
          darkTheme ? 'border-white/15 text-purple-200/80' : 'border-gray-100 text-gray-500'
        }`}
      >
        <ShieldCheck className={`w-4 h-4 flex-shrink-0 ${darkTheme ? 'text-cyan-300' : 'text-emerald-600'}`} />
        <span>Instant QR pass generation • Free &amp; Secure Registration</span>
      </div>
    </>
  );

  return (
    <div className={`min-h-screen flex flex-col relative overflow-x-hidden ${isVisualMode ? 'bg-[#F8FAF9] text-gray-900' : 'nexus-page-bg text-white'}`}>
      <Header
        isAdmin={false}
        onJumpToRegister={scrollToRegistrationForm}
        onJumpToLookup={scrollToLookup}
      />

      {isVisualMode ? (
        <main className="flex-1">
          <VisualFormLayout
            design={formDesign}
            activeEvent={activeEvent}
            footerSlot={renderTicketLookupAndGuidelines(false)}
          >
            {renderFormCardBody(false)}
          </VisualFormLayout>
        </main>
      ) : (
        <main className="flex-1 pb-16 relative">
          {/* Ambient Glowing Orbs & Light Waves */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[340px] rounded-full bg-cyan-400/15 blur-[110px]" />
            <div className="absolute top-64 -left-24 w-80 h-80 rounded-full bg-purple-500/25 blur-[100px]" />
            <div className="absolute top-[460px] -right-24 w-96 h-96 rounded-full bg-pink-500/25 blur-[120px]" />
          </div>

          {/* Hero Section */}
          <section className="relative pt-10 pb-8 sm:pt-16 sm:pb-12">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center relative z-10">
              {/* Division Heading directly on background (PNG Logo or fallback text) */}
              <div className="text-xs sm:text-sm md:text-base font-extrabold uppercase tracking-[0.28em] text-white/95 drop-shadow-[0_2px_12px_rgba(255,255,255,0.35)] mb-2 flex justify-center">
                <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} slot="hero" />
              </div>

              {/* Main Title Highlight: Semantic Hero Heading PNG or 3D NEXUS Fallback */}
              {settings.heroHeadingImageUrl && !activeEvent?.title ? (
                (() => {
                  const hc = settings.heroHeadingConfig || {};
                  const alignClass =
                    hc.align === 'left'
                      ? 'justify-start'
                      : hc.align === 'right'
                      ? 'justify-end'
                      : 'justify-center';
                  const filterStyle =
                    hc.blendMode === 'crisp-white'
                      ? 'brightness(0) invert(1) drop-shadow(0 2px 14px rgba(255,255,255,0.35))'
                      : hc.blendMode === 'light-glow'
                      ? 'drop-shadow(0 0 18px rgba(255,255,255,0.45)) drop-shadow(0 4px 14px rgba(103,232,249,0.28))'
                      : hc.blendMode === 'subtle-shadow'
                      ? 'drop-shadow(0 8px 20px rgba(0,0,0,0.45))'
                      : 'none';

                  return (
                    <h1
                      aria-label={heroTitle}
                      style={{
                        paddingTop: `${hc.verticalPadding ?? 8}px`,
                        paddingBottom: `${hc.verticalPadding ?? 8}px`,
                      }}
                      className={`relative flex ${alignClass} w-full`}
                    >
                      <img
                        src={resolveImageUrl(settings.heroHeadingImageUrl)}
                        alt={heroTitle}
                        style={{
                          maxWidth: `${hc.maxWidth ?? 85}%`,
                          filter: filterStyle,
                        }}
                        className="h-auto max-h-44 sm:max-h-60 md:max-h-72 object-contain block select-none pointer-events-none"
                      />
                    </h1>
                  );
                })()
              ) : (
                <div className="relative inline-block">
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-400/30 via-fuchsia-400/30 to-pink-500/30 blur-3xl rounded-full scale-110 pointer-events-none" />
                  <h1 className="relative text-5xl sm:text-7xl md:text-8xl font-black uppercase tracking-wider leading-none nexus-hero-3d select-none">
                    {heroTitle}
                  </h1>
                </div>
              )}

              {/* Subtitle Highlight: { "The Leaders Lab" } with glowing cyan-teal curly brackets & side accent lines */}
              <div className="mt-5 flex items-center justify-center gap-3 sm:gap-4 px-2">
                <span className="hidden sm:block h-px w-10 md:w-16 bg-gradient-to-r from-transparent to-cyan-300/80" />
                <div className="inline-flex items-center space-x-2 text-base sm:text-xl md:text-2xl font-semibold">
                  <span className="text-cyan-300 font-bold drop-shadow-[0_0_10px_rgba(103,232,249,0.75)]">
                    &#123;
                  </span>
                  <span className="italic bg-gradient-to-r from-amber-200 via-yellow-100 to-orange-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)]">
                    {heroSubtitle}
                  </span>
                  <span className="text-cyan-300 font-bold drop-shadow-[0_0_10px_rgba(103,232,249,0.75)]">
                    &#125;
                  </span>
                </div>
                <span className="hidden sm:block h-px w-10 md:w-16 bg-gradient-to-l from-transparent to-cyan-300/80" />
              </div>

              {/* Event Info Grid (2x2 Responsive Cards) */}
              <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 max-w-2xl mx-auto text-left text-xs sm:text-sm items-stretch">
                {[
                  { icon: Calendar, label: 'DATE', value: heroDate, iconColor: 'text-cyan-300' },
                  { icon: Clock, label: 'TIME', value: heroTime, iconColor: 'text-purple-200' },
                  { icon: MapPin, label: 'VENUE', value: heroVenue, iconColor: 'text-pink-300' },
                ].map(({ icon: Icon, label, value, iconColor }) => (
                  <div
                    key={label}
                    className="nexus-glass-card rounded-2xl p-3.5 sm:p-4 flex items-center space-x-3 h-full min-w-0 hover:bg-white/[0.13] transition-colors"
                  >
                    <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center flex-shrink-0">
                      <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${iconColor}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-purple-200/75 block">
                        {label}
                      </span>
                      <span className="font-semibold text-white truncate block mt-0.5">
                        {value}
                      </span>
                    </div>
                  </div>
                ))}

                {/* DELEGATE ENTRY Highlight Card */}
                <button
                  type="button"
                  onClick={scrollToRegistrationForm}
                  className="rounded-2xl p-3.5 sm:p-4 bg-gradient-to-r from-pink-500 via-fuchsia-600 to-violet-600 hover:from-pink-600 hover:to-violet-700 text-white border border-pink-300/40 shadow-[0_10px_30px_-4px_rgba(216,27,96,0.65)] flex items-center justify-between space-x-2 h-full active:scale-[0.98] transition-all touch-manipulation text-left"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-pink-100 block">
                      DELEGATE ENTRY
                    </span>
                    <span className="font-extrabold text-sm sm:text-base block truncate mt-0.5">
                      Register Now
                    </span>
                  </div>
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/20 border border-white/30 flex items-center justify-center flex-shrink-0 shadow-inner">
                    <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                  </div>
                </button>
              </div>
            </div>
          </section>

          {/* Main Content Container */}
          <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6 relative z-10">
            {/* Featured Poster Card */}
            {!eventSlug && (
              <div className="relative rounded-3xl p-3 sm:p-4 bg-gradient-to-br from-[#23063d]/95 via-[#320b57]/90 to-[#4a1060]/95 border border-white/20 shadow-[0_20px_50px_-10px_rgba(15,4,34,0.75)] overflow-hidden">
                <div className="absolute -top-12 -right-12 w-44 h-44 rounded-full bg-pink-500/20 blur-2xl pointer-events-none" />
                <div className="absolute -bottom-12 -left-12 w-44 h-44 rounded-full bg-purple-500/25 blur-2xl pointer-events-none" />

                {settings.posterUrl ? (
                  <div className="relative rounded-2xl overflow-hidden bg-black/25 border border-white/15">
                    <img
                      src={resolveImageUrl(settings.posterUrl)}
                      alt="Event Poster"
                      className="w-full h-auto max-h-[580px] object-contain mx-auto block"
                    />
                  </div>
                ) : (
                  /* Styled STUDENTS COUNCIL Artwork Fallback when no poster image is uploaded */
                  <div className="relative rounded-2xl p-6 sm:p-10 bg-gradient-to-br from-[#1f0636] via-[#2f0c52] to-[#3f0e58] border border-white/15 text-center space-y-4 overflow-hidden">
                    <div className="absolute top-4 right-4 w-24 h-24 rounded-full border border-pink-400/25 pointer-events-none" />
                    <div className="absolute -bottom-6 -left-6 w-32 h-32 rounded-full border border-cyan-300/20 pointer-events-none" />

                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-purple-200/90">
                      04 December 2026 • Friday 3:00 PM • Omassery
                    </p>
                    <h3 className="text-3xl sm:text-5xl font-black uppercase tracking-wide text-[#ff7052] drop-shadow-[0_4px_18px_rgba(255,112,82,0.4)]">
                      STUDENTS COUNCIL
                    </h3>
                    <p className="text-xs sm:text-sm font-semibold text-white/95">
                      Talk: <span className="text-cyan-200">Muhammed Anas K.P</span>{' '}
                      <span className="text-purple-200/80">(Secretary, SSF Kerala)</span>
                    </p>
                    <div className="pt-2 text-[11px] text-purple-200/75 flex flex-wrap items-center justify-center gap-3">
                      <span>{settings.sectorName || 'SSF OMESSERY DIVISION'}</span>
                      <span>•</span>
                      <span>{settings.contactPhone || '+91 97400 00000'}</span>
                    </div>
                  </div>
                )}

                <div className="mt-2.5 px-1 flex items-center justify-between text-[11px] text-purple-200/85 font-semibold relative z-10">
                  <span className="uppercase tracking-wider">Official Event Poster</span>
                  <span className="text-pink-300">
                    <DivisionTitle text={settings.sectorName || 'SSF OMESSERY DIVISION'} />
                  </span>
                </div>
              </div>
            )}

            {/* Registration & Lookup Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Deep-Violet/Magenta Delegate Registration Card */}
              <div
                ref={registrationFormRef}
                className="lg:col-span-7 rounded-3xl p-5 sm:p-8 bg-gradient-to-br from-[#350b5c]/90 via-[#4a116f]/85 to-[#701667]/85 backdrop-blur-xl border border-white/20 shadow-[0_20px_50px_-12px_rgba(15,4,34,0.75)] scroll-mt-24"
              >
                {renderFormCardBody(true)}
              </div>

              {/* Right Column: Ticket Lookup + Guidelines */}
              <div className="lg:col-span-5">
                {renderTicketLookupAndGuidelines(true)}
              </div>
            </div>
          </div>

          {/* Floating Circular Pink "+" Quick-Action Button */}
          <button
            type="button"
            onClick={scrollToRegistrationForm}
            aria-label="Quick Register"
            title="Jump to Delegate Registration"
            className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-pink-500 to-fuchsia-600 hover:from-pink-600 hover:to-fuchsia-700 text-white shadow-[0_10px_28px_rgba(236,72,153,0.6)] border border-pink-300/50 flex items-center justify-center active:scale-95 transition-all touch-manipulation"
          >
            <Plus className="w-6 h-6" />
          </button>
        </main>
      )}

      <TicketModal
        candidate={ticketModalData}
        isOpen={!!ticketModalData}
        onClose={() => setTicketModalData(null)}
        isNewRegistration={isNewRegistration}
      />

      <PhotoCropModal
        isOpen={!!pendingCropSrc}
        imageSrc={pendingCropSrc}
        onCancel={() => setPendingCropSrc('')}
        onRetake={() => {
          setPendingCropSrc('');
          photoInputRef.current?.click();
        }}
        onApply={(croppedDataUrl) => {
          setPhotoUrl(croppedDataUrl);
          setPendingCropSrc('');
        }}
      />

      <Footer dark={!isVisualMode} />
    </div>
  );
}
