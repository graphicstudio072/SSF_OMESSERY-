import React, { useState, useEffect } from 'react';
import {
  apiGetAllForms,
  apiCreateForm,
  apiUpdateForm,
  apiDeleteForm,
} from '../utils/api';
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

const HAS_OPTIONS = (t) => ['select', 'radio', 'checkbox'].includes(t);

export default function FormBuilderTab() {
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });

  // New template creation
  const [newTemplateName, setNewTemplateName] = useState('');
  const [creatingTemplate, setCreatingTemplate] = useState(false);

  // Editing field id
  const [editingFieldId, setEditingFieldId] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);

  // Add new field state
  const [newField, setNewField] = useState({
    label: '',
    type: 'text',
    placeholder: '',
    required: false,
    optionsText: '',
  });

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
    setEditingFieldId(null);
    setNotice({ type: '', text: '' });
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    if (!newTemplateName.trim()) return;
    setCreatingTemplate(true);
    setNotice({ type: '', text: '' });
    try {
      const res = await apiCreateForm({ name: newTemplateName.trim(), fields });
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
      });
      if (res.success) {
        setNotice({ type: 'success', text: 'Form configuration saved to database!' });
        await loadForms(selectedFormId);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to save form configuration' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddField = (e) => {
    e.preventDefault();
    if (!newField.label.trim()) return;

    const id = `custom_${Date.now()}`;
    const options = HAS_OPTIONS(newField.type)
      ? newField.optionsText
          .split(/[\n,]/)
          .map((o) => o.trim())
          .filter(Boolean)
      : [];

    if (HAS_OPTIONS(newField.type) && options.length === 0) {
      setNotice({ type: 'error', text: 'Please add at least one option (comma or newline separated).' });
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
    setNotice({ type: 'success', text: 'Field added. Click "Save Form Configuration" to publish.' });
  };

  const updateField = (id, patch) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const removeField = (id) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
    if (editingFieldId === id) setEditingFieldId(null);
  };

  const moveField = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= fields.length) return;
    setFields((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, item);
      return copy;
    });
  };

  const handleDrop = (dropIndex) => {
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

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-gray-400 flex items-center justify-center space-x-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        <span>Loading Form Builder...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center">
            <ClipboardList className="w-5 h-5 mr-2 text-emerald-700" />
            Registration Form Builder
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Add, edit, reorder, enable/disable, and mark registration form fields as required or optional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewMode((prev) => !prev)}
            className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              previewMode
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {previewMode ? <Pencil className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{previewMode ? 'Back to Builder' : 'Live Preview'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveConfig}
            disabled={saving}
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Form Configuration</span>
          </button>
        </div>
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

      {/* Template Switcher & New Template */}
      <div className="bg-emerald-50/40 p-4 rounded-2xl border border-emerald-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-5">
          <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
            Editing Form Template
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

        <form onSubmit={handleCreateTemplate} className="md:col-span-7 flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1">
            <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
              Create New Event Form Template
            </label>
            <input
              type="text"
              value={newTemplateName}
              onChange={(e) => setNewTemplateName(e.target.value)}
              placeholder="e.g. Delegate Camp Form"
              className="w-full px-3 py-2 text-xs bg-white border border-gray-300 rounded-xl outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creatingTemplate || !newTemplateName.trim()}
            className="inline-flex items-center justify-center space-x-1 px-3.5 py-2 bg-gray-800 hover:bg-black text-white rounded-xl text-xs font-semibold disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Template</span>
          </button>
        </form>
      </div>

      {previewMode ? (
        /* Live Form Preview */
        <div className="max-w-xl mx-auto bg-white p-6 sm:p-8 rounded-3xl border border-emerald-100 shadow-elevated space-y-4">
          <div className="pb-3 border-b border-gray-100">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              Live User Preview — {formName}
            </span>
            <h3 className="text-lg font-bold text-gray-900">Delegate Registration</h3>
          </div>

          {fields
            .filter((f) => f.enabled)
            .map((field) => (
              <div key={field.id} className="space-y-1">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>

                {field.type === 'sector' ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl text-center text-xs font-bold">
                      <span className="py-2 bg-emerald-800 text-white rounded-lg">Sector</span>
                      <span className="py-2 text-gray-600">Division</span>
                    </div>
                    <select disabled className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-500">
                      <option>— Select Your SECTOR —</option>
                    </select>
                  </div>
                ) : field.type === 'textarea' ? (
                  <textarea
                    disabled
                    rows={3}
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                  />
                ) : field.type === 'select' ? (
                  <select disabled className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-500">
                    <option>{field.placeholder || `— Select ${field.label} —`}</option>
                    {(field.options || []).map((opt, idx) => (
                      <option key={idx}>{opt}</option>
                    ))}
                  </select>
                ) : field.type === 'radio' ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(field.options || []).map((opt, idx) => (
                      <label key={idx} className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs">
                        <input type="radio" disabled name={`prev_${field.id}`} />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : field.type === 'checkbox' ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(field.options || []).map((opt, idx) => (
                      <label key={idx} className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs">
                        <input type="checkbox" disabled />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    type={field.type === 'phone' ? 'tel' : field.type}
                    disabled
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                  />
                )}
              </div>
            ))}

          <button
            type="button"
            disabled
            className="w-full py-3 bg-emerald-800 text-white rounded-2xl text-xs font-bold opacity-90"
          >
            Complete Registration &amp; Get Ticket
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Ordered Fields List */}
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
              Form Fields ({fields.filter((f) => f.enabled).length} active / {fields.length} total) — Drag or use arrows to reorder
            </h3>

            <div className="space-y-2.5">
              {fields.map((field, index) => {
                const isEditing = editingFieldId === field.id;
                return (
                  <div
                    key={field.id}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(index)}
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
                            <span className="text-xs font-bold text-gray-900 truncate">
                              {field.label}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] font-semibold uppercase">
                              {field.type}
                            </span>
                            {field.required && (
                              <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">
                                Required
                              </span>
                            )}
                            {field.isSystem && (
                              <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 text-[10px] font-medium">
                                Core
                              </span>
                            )}
                          </div>
                          {field.placeholder && (
                            <p className="text-[11px] text-gray-400 truncate">{field.placeholder}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center space-x-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => moveField(index, -1)}
                          disabled={index === 0}
                          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg disabled:opacity-30"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(index, 1)}
                          disabled={index === fields.length - 1}
                          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg disabled:opacity-30"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFieldId(isEditing ? null : field.id)}
                          className={`p-1.5 rounded-lg ${
                            isEditing ? 'bg-emerald-100 text-emerald-800' : 'text-gray-500 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                          title="Edit Field"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!field.isSystem && (
                          <button
                            type="button"
                            onClick={() => removeField(field.id)}
                            className="p-1.5 text-gray-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                            title="Delete Field"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Toggles Row */}
                    <div className="mt-2.5 pt-2.5 border-t border-gray-100 flex flex-wrap items-center gap-4 text-[11px]">
                      <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={field.enabled}
                          onChange={(e) => updateField(field.id, { enabled: e.target.checked })}
                          className="accent-emerald-700 rounded"
                        />
                        <span className="font-semibold text-gray-700">Enabled</span>
                      </label>

                      <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) => updateField(field.id, { required: e.target.checked })}
                          className="accent-emerald-700 rounded"
                        />
                        <span className="font-semibold text-gray-700">Required</span>
                      </label>
                    </div>

                    {/* Expanded Field Editor */}
                    {isEditing && (
                      <div className="mt-3 pt-3 border-t border-emerald-100 space-y-3 text-xs bg-emerald-50/30 p-3 rounded-xl">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                              Field Label
                            </label>
                            <input
                              type="text"
                              value={field.label}
                              onChange={(e) => updateField(field.id, { label: e.target.value })}
                              className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                              Placeholder
                            </label>
                            <input
                              type="text"
                              value={field.placeholder || ''}
                              onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                              className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs outline-none"
                            />
                          </div>
                        </div>

                        {HAS_OPTIONS(field.type) && (
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                              Options (comma or newline separated)
                            </label>
                            <textarea
                              rows={3}
                              value={(field.options || []).join('\n')}
                              onChange={(e) =>
                                updateField(field.id, {
                                  options: e.target.value
                                    .split(/[\n,]/)
                                    .map((o) => o.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Add Custom Field Form */}
          <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center">
              <Plus className="w-4 h-4 mr-1.5 text-emerald-700" />
              Add New Field
            </h3>

            <form onSubmit={handleAddField} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Field Label <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newField.label}
                  onChange={(e) => setNewField((p) => ({ ...p, label: e.target.value }))}
                  placeholder="e.g. Email Address, Age, T-Shirt Size"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Field Type</label>
                <select
                  value={newField.type}
                  onChange={(e) => setNewField((p) => ({ ...p, type: e.target.value }))}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Placeholder (Optional)
                </label>
                <input
                  type="text"
                  value={newField.placeholder}
                  onChange={(e) => setNewField((p) => ({ ...p, placeholder: e.target.value }))}
                  placeholder="Hint text shown inside input"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                />
              </div>

              {HAS_OPTIONS(newField.type) && (
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Options (comma or newline separated) <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={newField.optionsText}
                    onChange={(e) => setNewField((p) => ({ ...p, optionsText: e.target.value }))}
                    placeholder={'Option 1\nOption 2\nOption 3'}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:bg-white focus:border-emerald-600"
                  />
                </div>
              )}

              <label className="inline-flex items-center space-x-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newField.required}
                  onChange={(e) => setNewField((p) => ({ ...p, required: e.target.checked }))}
                  className="accent-emerald-700 rounded"
                />
                <span className="font-semibold text-gray-700 flex items-center">
                  <CheckSquare className="w-3.5 h-3.5 mr-1 text-emerald-700" />
                  Mark as Required
                </span>
              </label>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Field to Form</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
