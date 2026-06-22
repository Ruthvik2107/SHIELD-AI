const { validationResult } = require('express-validator');
const Faq = require('../models/Faq');
const { retrainFromFaqs } = require('../ai/nlpEngine');

exports.list = async (req, res) => {
  try {
    const faqs = await Faq.find().sort({ updatedAt: -1 });
    res.json({ success: true, faqs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.create = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const { question, answer, category, keywords, language } = req.body;
    const faq = await Faq.create({
      question,
      answer,
      category: category || 'general',
      keywords: keywords || [],
      language: language || 'en',
    });
    await retrainFromFaqs().catch(() => {});
    res.status(201).json({ success: true, faq });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.update = async (req, res) => {
  try {
    const faq = await Faq.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!faq) return res.status(404).json({ success: false, message: 'FAQ not found' });
    await retrainFromFaqs().catch(() => {});
    res.json({ success: true, faq });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.remove = async (req, res) => {
  try {
    await Faq.findByIdAndDelete(req.params.id);
    await retrainFromFaqs().catch(() => {});
    res.json({ success: true, message: 'FAQ removed' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.train = async (req, res) => {
  try {
    await retrainFromFaqs();
    const count = await Faq.countDocuments();
    res.json({ success: true, message: `NLP retrained on ${count} FAQs` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
