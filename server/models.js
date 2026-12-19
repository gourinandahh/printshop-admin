'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = model => ({ type: Schema.Types.ObjectId, ref: model });
const active = { type: Boolean, default: true };
const model = (name, fields) => mongoose.models[name] || mongoose.model(name, new Schema(fields, {
  timestamps: true,
  strict: true,
  minimize: false
}));

exports.Admin = model('Admin', {
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false }
});
exports.Category = model('Category', {
  name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
  active,
  order: { type: Number, default: 0, min: 0 }
});
exports.Service = model('Service', {
  name: { type: String, required: true, trim: true, maxlength: 150 },
  category: { ...ref('Category'), required: true },
  shortDescription: { type: String, trim: true, maxlength: 300 },
  description: { type: String, maxlength: 20000 },
  image: String,
  startingPrice: { type: Number, min: 0 },
  pricingUnit: String,
  deliveryTime: String,
  active
});
exports.Gallery = model('Gallery', {
  title: { type: String, required: true, trim: true, maxlength: 180 },
  category: ref('Category'),
  image: String,
  description: { type: String, maxlength: 5000 },
  beforeImage: String,
  afterImage: String,
  displayOrder: { type: Number, default: 0, min: 0 },
  active
});
exports.Enquiry = model('Enquiry', {
  customerName: { type: String, required: true, trim: true, maxlength: 150 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  service: ref('Service'),
  document: String,
  pages: { type: Number, min: 0 },
  language: String,
  requirements: { type: String, maxlength: 10000 },
  status: { type: String, enum: ['New', 'Contacted', 'In Progress', 'Completed', 'Rejected'], default: 'New' }
});
exports.Pricing = model('Pricing', {
  service: { ...ref('Service'), required: true },
  paperSize: { type: String, enum: ['A4', 'A3', 'Custom'] },
  customSize: String,
  printType: { type: String, enum: ['Black & White', 'Colour'] },
  side: { type: String, enum: ['Single-sided', 'Double-sided'] },
  perPagePrice: { type: Number, min: 0 },
  bulk: [{ _id: false, minQty: { type: Number, min: 1 }, maxQty: { type: Number, min: 1 }, price: { type: Number, min: 0 } }],
  extras: [{ _id: false, name: { type: String, trim: true }, amount: { type: Number, min: 0 } }]
});
