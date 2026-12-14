import React, { useState, useEffect, useRef } from 'react';
import {
  apiGetAllForms,
  apiCreateForm,
  apiUpdateForm,
  apiDeleteForm,
  apiUploadFormAsset,
} from '../utils/api';
import VisualFormLayout, { DEFAULT_FORM_DESIGN } from '../components/VisualFormLayout';
import {
  ClipboardList,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Eye,
  Pencil,
  Loader2,
  Check,
  AlertCircle,
  GripVertical,
  CheckSquare,
  Palette,
  Image as ImageIcon,
  Type,
  Minus,
  Monitor,
  Smartphone,
  Upload,
  Layout,
} from 'lucide-react';

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'select', label: 'Dropdown / Select' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Textarea' },
];

const GRADIENT_PRESETS = [
  { label: 'Soft Mint', value: 'linear-gradient(135deg, #F8FAF9 0%, #ECFDF5 100%)' },
  { label: 'Emerald Glow', value: 'linear-gradient(135deg, #065F46 0%, #10B981 100%)' },
  { label: 'Warm Cream', value: 'linear-gradient(135deg, #FFFBEB 0%, #F0FDF4 100%)' },
  { label: 'Deep Forest', value: 'linear-gradient(160deg, #064E3B 0%, #0F172A 100%)' },
];

const HAS_OPTIONS = (t) => ['select', 'radio', 'checkbox'].includes(t);

const mergeDesign = (d) => ({
  mode: d?.mode || 'standard',
  background: { ...DEFAULT_FORM_DESIGN.background, ...(d?.background || {}) },
  cardStyle: { ...DEFAULT_FORM_DESIGN.cardStyle, ...(d?.cardStyle || {}) },
  elements: Array.isArray(d?.elements) ? d.elements : [],
});

export default function FormBuilderTab() {
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [fields, setFields] = useState([]);
  const [design, setDesign] = useState(DEFAULT_FORM_DESIGN);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  // Designer sub-view & preview viewport
  const [activeSection, setActiveSection] = useState('canvas'); // 'canvas' | 'background' | 'elements' | 'fields'
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'mobile'
  const [selectedElementId, setSelectedElementId] = useState(null);

  // Template creation
  const [newTemplateName, setNewTemplateName] = useState('');
  const [creatingTemplate, setCreatingTemplate] = useState(false);

  // Field editing & add
  const [editingFieldId, setEditingFieldId] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [newField, setNewField] = useState({
    label: '',
    type: 'text',
    placeholder: '',
    required: false,
    optionsText: '',
  });

  const bgImageInputRef = useRef(null);
  const elementImageInputRef = useRef(null);

  const loadForms = async (preferredId) => {
    setLoading(true);
    try {
      const res = await apiGetAllForms();
      if (res.success && res.forms?.length > 0) {
        setForms(res.forms);
        const target =
          res.forms.find((f) => f._id === (preferredId || selectedFormId)) ||
          res.forms.find((f) => f.isDefault) ||
          res.forms[0];
        setSelectedFormId(target._id);
        setFormName(target.name);
        setFields(target.fields || []);
        setDesign(mergeDesign(target.design));
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load form templates' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForms();
  }, []);

  const handleSelectForm = (id) => {
    const found = forms.find((f) => f._id === id);
    if (!found) return;
    setSelectedFormId(found._id);
    setFormName(found.name);
    setFields(found.fields || []);
    setDesign(mergeDesign(found.design));
    setEditingFieldId(null);
    setSelectedElementId(null);
    setNotice({ type: '', text: '' });
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    if (!newTemplateName.trim()) return;
    setCreatingTemplate(true);
    setNotice({ type: '', text: '' });
    try {
      const res = await apiCreateForm({ name: newTemplateName.trim(), fields, design });
      if (res.success && res.form) {
        setNewTemplateName('');
        setNotice({ type: 'success', text: `Template "${res.form.name}" created.` });
        await loadForms(res.form._id);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to create template' });
    } finally {
      setCreatingTemplate(false);
    }
  };

  const handleDeleteTemplate = async () => {
    const activeForm = forms.find((f) => f._id === selectedFormId);
    if (!activeForm || activeForm.isDefault) return;
    if (!window.confirm(`Delete form template "${activeForm.name}"?`)) return;

    try {
      const res = await apiDeleteForm(activeForm._id);
      if (res.success) {
        setNotice({ type: 'success', text: 'Form template deleted.' });
        await loadForms();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to delete template' });
    }
  };

  const handleSaveConfig = async () => {
    if (!selectedFormId) return;
    setSaving(true);
    setNotice({ type: '', text: '' });
    try {
      const res = await apiUpdateForm(selectedFormId, {
        name: formName.trim() || 'Registration Form',
        fields,
        design,
      });
      if (res.success) {
        setNotice({ type: 'success', text: 'Form fields & visual template saved to database!' });
        await loadForms(selectedFormId);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to save configuration' });
    } finally {
      setSaving(false);
    }
  };

  // Design updaters
  const updateBg = (patch) =>
    setDesign((prev) => ({ ...prev, background: { ...prev.background, ...patch } }));

  const updateCard = (patch) =>
    setDesign((prev) => ({ ...prev, cardStyle: { ...prev.cardStyle, ...patch } }));

  const handleUploadBgImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'error', text: 'Image must be 5MB or smaller.' });
      return;
    }
    setUploadingAsset(true);
    try {
      const res = await apiUploadFormAsset(file);
      if (res.success && res.assetUrl) {
        updateBg({ type: 'image', imageUrl: res.assetUrl });
        setDesign((prev) => ({ ...prev, mode: 'visual' }));
        setNotice({ type: 'success', text: 'Background image uploaded! Click Save to persist.' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Upload failed' });
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleUploadElementImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'error', text: 'Image must be 5MB or smaller.' });
      return;
    }
    setUploadingAsset(true);
    try {
      const res = await apiUploadFormAsset(file);
      if (res.success && res.assetUrl) {
        const id = `el_${Date.now()}`;
        const newEl = {
          id,
          kind: 'image',
          placement: 'flow',
          side: 'center',
          x: 50,
          y: 12,
          width: 220,
          height: 0,
          zIndex: 10,
          padding: 8,
          opacity: 1,
          imageUrl: res.assetUrl,
          objectFit: 'contain',
        };
        setDesign((prev) => ({
          ...prev,
          mode: 'visual',
          elements: [...prev.elements, newEl],
        }));
        setSelectedElementId(id);
        setNotice({ type: 'success', text: 'Visual graphic added to canvas!' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Upload failed' });
    } finally {
      setUploadingAsset(false);
    }
  };

  const addTextElement = (variant = 'heading') => {
    const id = `el_${Date.now()}`;
    const defaults = {
      heading: { text: 'Annual Sector Council 2026', fontSize: 28, fontWeight: '800', color: '#064E3B' },
      subheading: { text: 'Delegate Registration Portal', fontSize: 16, fontWeight: '600', color: '#047857' },
      body: { text: 'Please fill out your details accurately below.', fontSize: 14, fontWeight: '400', color: '#374151' },
      note: { text: 'Note: Keep your QR pass ready at the gate.', fontSize: 12, fontWeight: '600', color: '#92400E' },
    }[variant];

    const newEl = {
      id,
      kind: 'text',
      placement: 'flow',
      side: 'center',
      x: 50,
      y: 12,
      width: 320,
      height: 0,
      zIndex: 15,
      padding: 6,
      opacity: 1,
      variant,
      align: 'center',
      ...defaults,
    };

    setDesign((prev) => ({
      ...prev,
      mode: 'visual',
      elements: [...prev.elements, newEl],
    }));
    setSelectedElementId(id);
  };

  const addDividerElement = () => {
    const id = `el_${Date.now()}`;
    const newEl = {
      id,
      kind: 'divider',
      placement: 'flow',
      side: 'center',
      x: 50,
      y: 20,
      width: 240,
      height: 0,
      zIndex: 10,
      padding: 8,
      opacity: 1,
      color: '#A7F3D0',
      thickness: 2,
    };
    setDesign((prev) => ({
      ...prev,
      mode: 'visual',
      elements: [...prev.elements, newEl],
    }));
    setSelectedElementId(id);
  };

  const updateElement = (id, patch) => {
    setDesign((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    }));
  };

  const deleteElement = (id) => {
    setDesign((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => el.id !== id),
    }));
    if (selectedElementId === id) setSelectedElementId(null);
  };

  const moveElement = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= design.elements.length) return;
    setDesign((prev) => {
      const copy = [...prev.elements];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return { ...prev, elements: copy };
    });
  };

  // Field management
  const handleAddField = (e) => {
    e.preventDefault();
    if (!newField.label.trim()) return;
    const id = `custom_${Date.now()}`;
    const options = HAS_OPTIONS(newField.type)
      ? newField.optionsText.split(/[\n,]/).map((o) => o.trim()).filter(Boolean)
      : [];

    if (HAS_OPTIONS(newField.type) && options.length === 0) {
      setNotice({ type: 'error', text: 'Please add at least one option.' });
      return;
    }

    setFields((prev) => [
      ...prev,
      {
        id,
        label: newField.label.trim(),
        type: newField.type,
        placeholder: newField.placeholder.trim(),
        required: newField.required,
        enabled: true,
        options,
        isSystem: false,
      },
    ]);
    setNewField({ label: '', type: 'text', placeholder: '', required: false, optionsText: '' });
    setNotice({ type: 'success', text: 'Field added. Click "Save Form & Design" to publish.' });
  };

  const updateField = (id, patch) =>
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const removeField = (id) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
    if (editingFieldId === id) setEditingFieldId(null);
  };

  const moveField = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return { ...prev, fields: copy } && copy;
    });
  };

  const handleFieldDrop = (dropIndex) => {
    if (dragIndex === null || dragIndex === dropIndex) return;
    setFields((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(dragIndex, 1);
      copy.splice(dropIndex, 0, moved);
      return copy;
    });
    setDragIndex(null);
  };

  const activeForm = forms.find((f) => f._id === selectedFormId);
  const selectedEl = design.elements.find((el) => el.id === selectedElementId);

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-gray-400 flex items-center justify-center space-x-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        <span>Loading Visual Form &amp; Template Designer...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <Layout className="w-5 h-5 mr-2 text-emerald-700" />
            Visual Form &amp; Template Designer
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Design everything below the top Header: backgrounds, graphics, text blocks, and form fields.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveConfig}
          disabled={saving}
          className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Save Form &amp; Design</span>
        </button>
      </div>

      {/* Notice */}
      {notice.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-center ${
            notice.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'success' ? (
            <Check className="w-4 h-4 mr-2 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 text-red-600 flex-shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Template Switcher + Layout Mode */}
      <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-4">
          <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
            Active Template
          </label>
          <div className="flex items-center gap-2">
            <select
              value={selectedFormId}
              onChange={(e) => handleSelectForm(e.target.value)}
              className="flex-1 px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl font-semibold text-gray-800 outline-none"
            >
              {forms.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name} {f.isDefault ? '(Default)' : ''}
                </option>
              ))}
            </select>
            {activeForm && !activeForm.isDefault && (
              <button
                type="button"
                onClick={handleDeleteTemplate}
                className="p-2 text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl"
                title="Delete Template"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-3">
          <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
            Public Layout Mode
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-white rounded-xl border border-gray-200 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setDesign((p) => ({ ...p, mode: 'standard' }))}
              className={`py-1.5 rounded-lg transition-all ${
                design.mode === 'standard' ? 'bg-emerald-800 text-white' : 'text-gray-600'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              onClick={() => setDesign((p) => ({ ...p, mode: 'visual' }))}
              className={`py-1.5 rounded-lg transition-all ${
                design.mode === 'visual' ? 'bg-emerald-800 text-white' : 'text-gray-600'
              }`}
            >
              Visual Canvas
            </button>
          </div>
        </div>

        <form onSubmit={handleCreateTemplate} className="lg:col-span-5 flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
              Save As New Template
            </label>
            <input
              type="text"
              value={newTemplateName}
              onChange={(e) => setNewTemplateName(e.target.value)}
              placeholder="e.g. Camp Visual Template"
              className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creatingTemplate || !newTemplateName.trim()}
            className="inline-flex items-center justify-center space-x-1 px-3 py-2 bg-gray-800 hover:bg-black text-white rounded-xl text-xs font-semibold disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create</span>
          </button>
        </form>
      </div>

      {/* Designer Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'canvas', label: 'Live Canvas & Preview', icon: Eye },
          { id: 'background', label: 'Background & Card', icon: Palette },
          { id: 'elements', label: 'Graphics & Text Blocks', icon: ImageIcon },
          { id: 'fields', label: 'Form Fields', icon: ClipboardList },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveSection(id)}
            className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
              activeSection === id
                ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-emerald-50'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1. LIVE CANVAS & PREVIEW */}
      {activeSection === 'canvas' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-gray-500">
              {design.mode === 'visual'
                ? 'Visual Canvas Mode is ACTIVE. Drag free-canvas elements directly or edit in Graphics/Fields tabs.'
                : 'Standard Mode is active. Switch Public Layout Mode to "Visual Canvas" to publish this custom design.'}
            </span>
            <div className="inline-flex items-center gap-1 p-1 bg-gray-100 rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  viewport === 'desktop' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-gray-600'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  viewport === 'mobile' ? 'bg-white text-emerald-800 shadow-2xs' : 'text-gray-600'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          <div className="bg-gray-200/70 p-3 sm:p-5 rounded-3xl border border-gray-300 overflow-x-auto">
            <div
              className={`mx-auto bg-white rounded-2xl overflow-hidden shadow-xl border border-gray-200 transition-all ${
                viewport === 'mobile' ? 'max-w-[390px]' : 'w-full'
              }`}
            >
              {/* Intact Top Header Preview */}
              <div className="px-4 py-2.5 bg-white border-b border-emerald-100 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-bold text-[10px]">
                    SSF
                  </div>
                  <span className="font-bold text-gray-900">SSF OMESSERY DIVISION</span>
                </div>
                <span className="text-[10px] text-gray-400">Intact Top Header</span>
              </div>

              {/* Everything Below Header */}
              <VisualFormLayout
                design={design}
                interactive={true}
                selectedElementId={selectedElementId}
                onSelectElement={(id) => {
                  setSelectedElementId(id);
                }}
                onMoveCanvasElement={(id, x, y) => updateElement(id, { x, y })}
                isMobilePreview={viewport === 'mobile'}
              >
                <div className="space-y-3.5">
                  <h3
                    style={{ color: design.cardStyle.labelColor }}
                    className="text-base font-bold border-b border-gray-100 pb-2"
                  >
                    Delegate Registration
                  </h3>
                  {fields
                    .filter((f) => f.enabled)
                    .map((f) => (
                      <div key={f.id} className="space-y-1">
                        <label
                          style={{ color: design.cardStyle.labelColor }}
                          className="block text-xs font-bold uppercase tracking-wider"
                        >
                          {f.label} {f.required && <span className="text-red-500">*</span>}
                        </label>
                        <input
                          type="text"
                          disabled
                          placeholder={f.placeholder || f.type}
                          style={{ backgroundColor: design.cardStyle.inputBg }}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-xs"
                        />
                      </div>
                    ))}
                  <button
                    type="button"
                    disabled
                    style={{
                      backgroundColor: design.cardStyle.buttonBg,
                      color: design.cardStyle.buttonText,
                    }}
                    className="w-full py-3 rounded-2xl text-xs font-bold shadow-sm"
                  >
                    {design.cardStyle.submitLabel || 'Complete Registration & Get Ticket'}
                  </button>
                </div>
              </VisualFormLayout>
            </div>
          </div>
        </div>
      )}

      {/* 2. BACKGROUND & CARD STYLING */}
      {activeSection === 'background' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Background Settings */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Canvas Background</h3>

            <div className="grid grid-cols-3 gap-2">
              {['solid', 'gradient', 'image'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    updateBg({ type: t });
                    setDesign((p) => ({ ...p, mode: 'visual' }));
                  }}
                  className={`py-2 rounded-xl font-bold capitalize border ${
                    design.background.type === t
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-gray-50 text-gray-700 border-gray-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {design.background.type === 'solid' && (
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={design.background.color}
                  onChange={(e) => updateBg({ color: e.target.value })}
                  className="w-10 h-10 rounded-xl border border-gray-300 cursor-pointer"
                />
                <span className="font-mono font-bold text-gray-700">{design.background.color}</span>
              </div>
            )}

            {design.background.type === 'gradient' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {GRADIENT_PRESETS.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() => updateBg({ gradient: g.value })}
                      className="flex items-center space-x-2 p-2 rounded-xl border border-gray-200 hover:border-emerald-500"
                    >
                      <span
                        style={{ backgroundImage: g.value }}
                        className="w-6 h-6 rounded-lg border border-gray-300 flex-shrink-0"
                      />
                      <span className="font-semibold text-gray-700">{g.label}</span>
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={design.background.gradient}
                  onChange={(e) => updateBg({ gradient: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl font-mono text-[11px]"
                />
              </div>
            )}

            {design.background.type === 'image' && (
              <div className="space-y-3">
                <input
                  ref={bgImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBgImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bgImageInputRef.current?.click()}
                  disabled={uploadingAsset}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-semibold"
                >
                  {uploadingAsset ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Upload Background Image</span>
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Sizing</label>
                    <select
                      value={design.background.imageSize}
                      onChange={(e) => updateBg({ imageSize: e.target.value })}
                      className="w-full px-2.5 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                    >
                      <option value="cover">Cover</option>
                      <option value="contain">Contain</option>
                      <option value="auto">Original</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Repeat</label>
                    <select
                      value={design.background.imageRepeat}
                      onChange={(e) => updateBg({ imageRepeat: e.target.value })}
                      className="w-full px-2.5 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                    >
                      <option value="no-repeat">No Repeat</option>
                      <option value="repeat">Repeat</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block font-semibold text-gray-600 mb-1">
                White Overlay Opacity ({Math.round((design.background.overlayOpacity || 0) * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={design.background.overlayOpacity || 0}
                onChange={(e) => updateBg({ overlayOpacity: parseFloat(e.target.value) })}
                className="w-full accent-emerald-700"
              />
            </div>
          </div>

          {/* Form Card Styling */}
          <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4 text-xs">
            <h3 className="text-sm font-bold text-gray-900">Form Card &amp; Button Styling</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-600 mb-1">
                  Card Max Width ({design.cardStyle.maxWidth}px)
                </label>
                <input
                  type="range"
                  min={420}
                  max={960}
                  step={20}
                  value={design.cardStyle.maxWidth}
                  onChange={(e) => updateCard({ maxWidth: Number(e.target.value) })}
                  className="w-full accent-emerald-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-600 mb-1">
                  Card Padding ({design.cardStyle.padding}px)
                </label>
                <input
                  type="range"
                  min={12}
                  max={48}
                  step={2}
                  value={design.cardStyle.padding}
                  onChange={(e) => updateCard({ padding: Number(e.target.value) })}
                  className="w-full accent-emerald-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { key: 'backgroundColor', label: 'Card Bg' },
                { key: 'borderColor', label: 'Card Border' },
                { key: 'labelColor', label: 'Label Color' },
                { key: 'inputBg', label: 'Input Bg' },
                { key: 'buttonBg', label: 'Button Bg' },
                { key: 'buttonText', label: 'Button Text' },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="block font-semibold text-gray-600 mb-1">{label}</label>
                  <div className="flex items-center space-x-2 p-1 bg-gray-50 border border-gray-200 rounded-xl">
                    <input
                      type="color"
                      value={design.cardStyle[key]}
                      onChange={(e) => updateCard({ [key]: e.target.value })}
                      className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="font-mono text-[10px]">{design.cardStyle[key]}</span>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block font-semibold text-gray-600 mb-1">Submit Button Text</label>
              <input
                type="text"
                value={design.cardStyle.submitLabel}
                onChange={(e) => updateCard({ submitLabel: e.target.value })}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. VISUAL ELEMENTS (IMAGES, TEXT BLOCKS, DIVIDERS) */}
      {activeSection === 'elements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100 flex flex-wrap gap-2">
              <input
                ref={elementImageInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadElementImage}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => elementImageInputRef.current?.click()}
                disabled={uploadingAsset}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-emerald-800 text-white rounded-xl text-xs font-semibold"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>+ Upload Graphic / Logo</span>
              </button>
              <button
                type="button"
                onClick={() => addTextElement('heading')}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white border border-gray-300 text-gray-800 rounded-xl text-xs font-semibold hover:bg-gray-50"
              >
                <Type className="w-3.5 h-3.5" />
                <span>+ Heading</span>
              </button>
              <button
                type="button"
                onClick={() => addTextElement('body')}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white border border-gray-300 text-gray-800 rounded-xl text-xs font-semibold hover:bg-gray-50"
              >
                <Type className="w-3.5 h-3.5" />
                <span>+ Text / Note</span>
              </button>
              <button
                type="button"
                onClick={addDividerElement}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white border border-gray-300 text-gray-800 rounded-xl text-xs font-semibold hover:bg-gray-50"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>+ Divider</span>
              </button>
            </div>

            {design.elements.length === 0 ? (
              <div className="p-8 bg-gray-50 rounded-2xl border border-dashed border-gray-300 text-center text-xs text-gray-500">
                No visual elements added yet. Use the buttons above to upload banners/logos or add text blocks.
              </div>
            ) : (
              <div className="space-y-2">
                {design.elements.map((el, idx) => (
                  <div
                    key={el.id}
                    onClick={() => setSelectedElementId(el.id)}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer ${
                      selectedElementId === el.id
                        ? 'bg-emerald-50/70 border-emerald-500'
                        : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-gray-900 capitalize">
                        {el.kind} ({el.placement === 'canvas' ? `Canvas ${el.x}%, ${el.y}%` : `Flow · ${el.side}`})
                      </span>
                      {el.text && <p className="text-[11px] text-gray-500 truncate">{el.text}</p>}
                    </div>
                    <div className="flex items-center space-x-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveElement(idx, -1);
                        }}
                        disabled={idx === 0}
                        className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveElement(idx, 1);
                        }}
                        disabled={idx === design.elements.length - 1}
                        className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteElement(el.id);
                        }}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Element Inspector */}
          <div className="lg:col-span-6 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm text-xs space-y-4">
            {!selectedEl ? (
              <p className="text-gray-400 text-center py-8">
                Select an element on the left to customize its width, height, side/position, and styling.
              </p>
            ) : (
              <>
                <h3 className="text-sm font-bold text-gray-900 capitalize">
                  Edit {selectedEl.kind} Element
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Placement Mode</label>
                    <select
                      value={selectedEl.placement}
                      onChange={(e) => updateElement(selectedEl.id, { placement: e.target.value })}
                      className="w-full px-2.5 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                    >
                      <option value="flow">Flow Above Form</option>
                      <option value="canvas">Free Canvas (X/Y %)</option>
                    </select>
                  </div>

                  {selectedEl.placement === 'flow' ? (
                    <div>
                      <label className="block font-semibold text-gray-600 mb-1">Side / Alignment</label>
                      <select
                        value={selectedEl.side}
                        onChange={(e) => updateElement(selectedEl.id, { side: e.target.value })}
                        className="w-full px-2.5 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block font-semibold text-gray-600 mb-1">Layer (z-index)</label>
                      <input
                        type="number"
                        value={selectedEl.zIndex}
                        onChange={(e) => updateElement(selectedEl.id, { zIndex: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                      />
                    </div>
                  )}
                </div>

                {selectedEl.placement === 'canvas' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-gray-600 mb-1">X ({selectedEl.x}%)</label>
                      <input
                        type="range"
                        min={4}
                        max={96}
                        value={selectedEl.x}
                        onChange={(e) => updateElement(selectedEl.id, { x: Number(e.target.value) })}
                        className="w-full accent-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-600 mb-1">Y ({selectedEl.y}%)</label>
                      <input
                        type="range"
                        min={4}
                        max={96}
                        value={selectedEl.y}
                        onChange={(e) => updateElement(selectedEl.id, { y: Number(e.target.value) })}
                        className="w-full accent-emerald-700"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Width (px)</label>
                    <input
                      type="number"
                      value={selectedEl.width || 0}
                      onChange={(e) => updateElement(selectedEl.id, { width: Number(e.target.value) })}
                      className="w-full px-2 py-1.5 bg-gray-50 border border-gray-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Height (0=auto)</label>
                    <input
                      type="number"
                      value={selectedEl.height || 0}
                      onChange={(e) => updateElement(selectedEl.id, { height: Number(e.target.value) })}
                      className="w-full px-2 py-1.5 bg-gray-50 border border-gray-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-600 mb-1">Padding (px)</label>
                    <input
                      type="number"
                      value={selectedEl.padding || 0}
                      onChange={(e) => updateElement(selectedEl.id, { padding: Number(e.target.value) })}
                      className="w-full px-2 py-1.5 bg-gray-50 border border-gray-300 rounded-lg"
                    />
                  </div>
                </div>

                {selectedEl.kind === 'text' && (
                  <div className="space-y-3">
                    <div>
                      <label className="block font-semibold text-gray-600 mb-1">Text Content</label>
                      <textarea
                        rows={2}
                        value={selectedEl.text}
                        onChange={(e) => updateElement(selectedEl.id, { text: e.target.value })}
                        className="w-full px-2.5 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block font-semibold text-gray-600 mb-1">Font Size</label>
                        <input
                          type="number"
                          value={selectedEl.fontSize || 20}
                          onChange={(e) => updateElement(selectedEl.id, { fontSize: Number(e.target.value) })}
                          className="w-full px-2 py-1.5 bg-gray-50 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-600 mb-1">Weight</label>
                        <select
                          value={selectedEl.fontWeight || '700'}
                          onChange={(e) => updateElement(selectedEl.id, { fontWeight: e.target.value })}
                          className="w-full px-2 py-1.5 bg-gray-50 border border-gray-300 rounded-lg"
                        >
                          <option value="400">Regular</option>
                          <option value="600">SemiBold</option>
                          <option value="700">Bold</option>
                          <option value="800">ExtraBold</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-600 mb-1">Color</label>
                        <input
                          type="color"
                          value={selectedEl.color || '#111827'}
                          onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })}
                          className="w-full h-8 rounded border border-gray-300 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. FORM FIELDS */}
      {activeSection === 'fields' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-2.5">
            {fields.map((field, index) => {
              const isEditing = editingFieldId === field.id;
              return (
                <div
                  key={field.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleFieldDrop(index)}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    field.enabled
                      ? 'bg-white border-gray-200 shadow-2xs'
                      : 'bg-gray-50 border-dashed border-gray-300 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <GripVertical className="w-4 h-4 text-gray-400 cursor-grab flex-shrink-0" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-gray-900 truncate">{field.label}</span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] font-semibold uppercase">
                            {field.type}
                          </span>
                          {field.required && (
                            <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">
                              Required
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => moveField(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveField(index, 1)}
                        disabled={index === fields.length - 1}
                        className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFieldId(isEditing ? null : field.id)}
                        className="p-1.5 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {!field.isSystem && (
                        <button
                          type="button"
                          onClick={() => removeField(field.id)}
                          className="p-1.5 text-gray-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-4 text-[11px]">
                    <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.enabled}
                        onChange={(e) => updateField(field.id, { enabled: e.target.checked })}
                        className="accent-emerald-700"
                      />
                      <span className="font-semibold text-gray-700">Enabled</span>
                    </label>
                    <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => updateField(field.id, { required: e.target.checked })}
                        className="accent-emerald-700"
                      />
                      <span className="font-semibold text-gray-700">Required</span>
                    </label>
                  </div>

                  {isEditing && (
                    <div className="mt-3 pt-3 border-t border-emerald-100 space-y-2.5 text-xs bg-emerald-50/30 p-3 rounded-xl">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => updateField(field.id, { label: e.target.value })}
                          placeholder="Label"
                          className="px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg"
                        />
                        <input
                          type="text"
                          value={field.placeholder || ''}
                          onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                          placeholder="Placeholder"
                          className="px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg"
                        />
                      </div>
                      {HAS_OPTIONS(field.type) && (
                        <textarea
                          rows={2}
                          value={(field.options || []).join('\n')}
                          onChange={(e) =>
                            updateField(field.id, {
                              options: e.target.value.split(/[\n,]/).map((o) => o.trim()).filter(Boolean),
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg"
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center">
              <Plus className="w-4 h-4 mr-1.5 text-emerald-700" />
              Add New Field
            </h3>
            <form onSubmit={handleAddField} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={newField.label}
                onChange={(e) => setNewField((p) => ({ ...p, label: e.target.value }))}
                placeholder="Field Label (e.g. Email, Age)"
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl"
              />
              <select
                value={newField.type}
                onChange={(e) => setNewField((p) => ({ ...p, type: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl"
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <input
                type="text"
                value={newField.placeholder}
                onChange={(e) => setNewField((p) => ({ ...p, placeholder: e.target.value }))}
                placeholder="Placeholder (optional)"
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl"
              />
              {HAS_OPTIONS(newField.type) && (
                <textarea
                  rows={2}
                  value={newField.optionsText}
                  onChange={(e) => setNewField((p) => ({ ...p, optionsText: e.target.value }))}
                  placeholder="Options (comma or newline separated)"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl"
                />
              )}
              <label className="inline-flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newField.required}
                  onChange={(e) => setNewField((p) => ({ ...p, required: e.target.checked }))}
                  className="accent-emerald-700"
                />
                <span className="font-semibold text-gray-700 flex items-center">
                  <CheckSquare className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                  Required Field
                </span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold"
              >
                + Add Field
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
