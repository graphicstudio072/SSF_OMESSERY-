const FormConfig = require('../models/FormConfig');
const { DEFAULT_FORM_FIELDS, DEFAULT_FORM_DESIGN } = require('../models/FormConfig');

// Ensure a default FormConfig exists in DB
const ensureDefaultForm = async () => {
  let form = await FormConfig.findOne({ isDefault: true });
  if (!form) {
    form = await FormConfig.findOne();
    if (form) {
      form.isDefault = true;
      await form.save();
    } else {
      form = new FormConfig({
        name: 'Default Registration Form',
        isDefault: true,
        fields: DEFAULT_FORM_FIELDS,
      });
      await form.save();
    }
  }
  return form;
};

// Public: Get active default form configuration
exports.getActiveForm = async (req, res) => {
  try {
    const form = await ensureDefaultForm();
    return res.status(200).json({ success: true, form });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load form configuration',
      error: error.message,
    });
  }
};

// Admin: Get all form templates
exports.getAllForms = async (req, res) => {
  try {
    await ensureDefaultForm();
    const forms = await FormConfig.find().sort({ isDefault: -1, createdAt: 1 });
    return res.status(200).json({ success: true, forms });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch form templates',
      error: error.message,
    });
  }
};

// Admin: Create a new form template
exports.createForm = async (req, res) => {
  try {
    const { name, fields, design, isDefault } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Form template name is required' });
    }

    if (isDefault) {
      await FormConfig.updateMany({}, { isDefault: false });
    }

    const form = new FormConfig({
      name: name.trim(),
      isDefault: Boolean(isDefault),
      fields: Array.isArray(fields) && fields.length > 0 ? fields : DEFAULT_FORM_FIELDS,
      design: design || DEFAULT_FORM_DESIGN,
    });
    await form.save();

    return res.status(201).json({
      success: true,
      message: 'Form template created successfully!',
      form,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create form template',
      error: error.message,
    });
  }
};

// Admin: Update a form template (fields + visual design)
exports.updateForm = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, fields, design, isDefault } = req.body;

    const form = await FormConfig.findById(id);
    if (!form) {
      return res.status(404).json({ success: false, message: 'Form template not found' });
    }

    if (name !== undefined && name.trim()) {
      form.name = name.trim();
    }

    if (Array.isArray(fields)) {
      if (fields.length === 0) {
        return res.status(400).json({ success: false, message: 'Form must contain at least one field' });
      }
      form.fields = fields;
    }

    if (design !== undefined && typeof design === 'object') {
      form.design = {
        mode: design.mode || 'standard',
        background: { ...DEFAULT_FORM_DESIGN.background, ...(design.background || {}) },
        cardStyle: { ...DEFAULT_FORM_DESIGN.cardStyle, ...(design.cardStyle || {}) },
        elements: Array.isArray(design.elements) ? design.elements : [],
      };
    }

    if (isDefault === true) {
      await FormConfig.updateMany({ _id: { $ne: id } }, { isDefault: false });
      form.isDefault = true;
    }

    await form.save();

    return res.status(200).json({
      success: true,
      message: 'Form configuration & design saved successfully!',
      form,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update form configuration',
      error: error.message,
    });
  }
};

// Admin: Upload visual designer asset (background or decorative graphic) to MongoDB as Base64 Data URI
exports.uploadFormAsset = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file uploaded.' });
    }

    const base64 = req.file.buffer.toString('base64');
    const assetUrl = `data:${req.file.mimetype};base64,${base64}`;

    return res.status(200).json({
      success: true,
      message: 'Asset uploaded successfully!',
      assetUrl,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to upload asset',
      error: error.message,
    });
  }
};

// Admin: Delete a non-default form template
exports.deleteForm = async (req, res) => {
  try {
    const { id } = req.params;
    const form = await FormConfig.findById(id);
    if (!form) {
      return res.status(404).json({ success: false, message: 'Form template not found' });
    }
    if (form.isDefault) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete the default active registration form.',
      });
    }

    await FormConfig.findByIdAndDelete(id);
    return res.status(200).json({
      success: true,
      message: 'Form template deleted successfully.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete form template',
      error: error.message,
    });
  }
};

module.exports.ensureDefaultForm = ensureDefaultForm;
