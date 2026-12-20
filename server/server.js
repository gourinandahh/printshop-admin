'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const M = require('./models');
const Rep = require('./reports');
const { rx, dt } = Rep;

const app = express();
const PORT = Number(process.env.PORT || 5000);
const ROOT = path.join(__dirname, '..');
const UPLOADS = path.join(__dirname, 'uploads');
const PRIVATE = path.join(__dirname, 'private');
const MAX_FILE_SIZE = 25 * 1024 * 1024;

for (const dir of [UPLOADS, PRIVATE]) fs.mkdirSync(dir, { recursive: true });

function validateConfig() {
  const missing = ['MONGO_URI', 'JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']
    .filter((key) => !process.env[key] || /<.*>/.test(process.env[key]));
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`);
  }
  if (process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }
  if (process.env.ADMIN_PASSWORD.length < 10) {
    throw new Error('ADMIN_PASSWORD must contain at least 10 characters.');
  }
}

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(x => x.trim()) : true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use('/uploads', express.static(UPLOADS, { fallthrough: false, maxAge: '1d' }));

const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, file.fieldname === 'document' ? PRIVATE : UPLOADS);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: 8, fields: 60 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const image = file.fieldname !== 'document';
    const allowed = image
      ? ['.jpg', '.jpeg', '.png', '.webp', '.gif']
      : ['.pdf', '.doc', '.docx'];
    if (!allowed.includes(ext)) return cb(new Error(`Unsupported file type for ${file.fieldname}.`));
    cb(null, true);
  }
}).any();

function saveUploadedFields(req, res, next) {
  for (const file of req.files || []) {
    req.body[file.fieldname] = file.fieldname === 'document'
      ? file.filename
      : `/uploads/${file.filename}`;
  }
  next();
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required.' });
  try {
    req.admin = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please sign in again.' });
  }
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// Authentication
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const admin = await M.Admin.findOne({ email }).select('+password');
  if (!admin || !(await bcrypt.compare(password, admin.password))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  const token = jwt.sign(
    { id: admin._id.toString(), email: admin.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h', issuer: 'printshop-admin' }
  );
  res.json({ token, expiresIn: process.env.JWT_EXPIRES_IN || '12h' });
}));

// Public customer endpoints
app.get('/api/public/services', asyncHandler(async (req, res) => {
  const services = await M.Service.find({ active: true })
    .populate('category', 'name')
    .sort({ name: 1 })
    .lean();
  res.json(services);
}));

app.post('/api/enquiries', upload, saveUploadedFields, asyncHandler(async (req, res) => {
  const body = req.body;
  body.customerName = String(body.customerName || '').trim();
  body.phone = String(body.phone || '').trim();
  if (!body.customerName || !body.phone) {
    return res.status(400).json({ error: 'Customer name and phone number are required.' });
  }
  delete body.status; // Public users cannot choose an internal status.
  const enquiry = await M.Enquiry.create(body);
  res.status(201).json({ message: 'Your enquiry has been submitted.', enquiryId: enquiry._id });
}));

// Generic authenticated CRUD routes
const crud = (Model, options = {}) => {
  const router = express.Router();
  const { search = [], filters = [], pop, sort = '-createdAt', prep = value => value } = options;

  router.get('/', asyncHandler(async (req, res) => {
    const query = req.query;
    const filter = {};
    const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 10, 1), 200);
    for (const key of filters) {
      if (query[key] !== undefined && query[key] !== '') filter[key] = query[key];
    }
    if (query.q && search.length) filter.$or = search.map(key => ({ [key]: rx(query.q) }));
    dt(query, filter);

    let request = Model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit);
    if (pop) request = request.populate(pop);
    const [items, total] = await Promise.all([request.lean(), Model.countDocuments(filter)]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  }));

  router.get('/:id', asyncHandler(async (req, res) => {
    let request = Model.findById(req.params.id);
    if (pop) request = request.populate(pop);
    const item = await request.lean();
    if (!item) return res.status(404).json({ error: 'Record not found.' });
    res.json(item);
  }));

  router.post('/', upload, saveUploadedFields, asyncHandler(async (req, res) => {
    const item = await Model.create(prep(req.body));
    res.status(201).json(item);
  }));

  router.put('/:id', upload, saveUploadedFields, asyncHandler(async (req, res) => {
    const item = await Model.findByIdAndUpdate(
      req.params.id,
      prep(req.body),
      { new: true, runValidators: true, context: 'query' }
    );
    if (!item) return res.status(404).json({ error: 'Record not found.' });
    res.json(item);
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const item = await Model.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'Record not found.' });
    res.json({ ok: true });
  }));
  return router;
};

const parseArray = value => {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value || '[]'); }
  catch { throw new Error('Invalid pricing data. Please check the bulk pricing and extra charges.'); }
};

app.put('/api/categories/reorder', auth, asyncHandler(async (req, res) => {
  if (!Array.isArray(req.body.ids)) return res.status(400).json({ error: 'ids must be an array.' });
  await M.Category.bulkWrite(req.body.ids.map((id, order) => ({
    updateOne: { filter: { _id: id }, update: { $set: { order } } }
  })));
  res.json({ ok: true });
}));

app.use('/api/categories', auth, crud(M.Category, {
  search: ['name'], filters: ['active'], sort: 'order'
}));
app.use('/api/services', auth, crud(M.Service, {
  search: ['name', 'shortDescription'], filters: ['category', 'active'], pop: 'category'
}));
app.use('/api/gallery', auth, crud(M.Gallery, {
  search: ['title'], filters: ['category', 'active'], pop: 'category', sort: 'displayOrder'
}));

app.get('/api/enquiries/:id/document', auth, asyncHandler(async (req, res) => {
  const enquiry = await M.Enquiry.findById(req.params.id).lean();
  if (!enquiry || !enquiry.document) return res.status(404).json({ error: 'No document is attached to this enquiry.' });
  const filePath = path.join(PRIVATE, path.basename(enquiry.document));
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'The uploaded document is no longer available.' });
  res.download(filePath);
}));
app.use('/api/enquiries', auth, crud(M.Enquiry, {
  search: ['customerName', 'phone'], filters: ['service', 'status'], pop: 'service'
}));
app.use('/api/pricing', auth, crud(M.Pricing, {
  filters: ['service'], pop: 'service',
  prep: body => ({ ...body, bulk: parseArray(body.bulk), extras: parseArray(body.extras) })
}));

app.get('/api/dashboard', auth, asyncHandler(async (req, res) => {
  const count = (model, filter = {}) => model.countDocuments(filter);
  const [totalServices, activeServices, totalEnquiries, newEnquiries, inProgressEnquiries,
    completedEnquiries, totalGallery, recent] = await Promise.all([
    count(M.Service), count(M.Service, { active: true }), count(M.Enquiry),
    count(M.Enquiry, { status: 'New' }), count(M.Enquiry, { status: 'In Progress' }),
    count(M.Enquiry, { status: 'Completed' }), count(M.Gallery),
    M.Enquiry.find().sort('-createdAt').limit(6).populate('service', 'name').lean()
  ]);
  res.json({ totalServices, activeServices, totalEnquiries, newEnquiries,
    inProgressEnquiries, completedEnquiries, totalGallery, recent });
}));

app.get('/api/reports/:type', auth, asyncHandler(async (req, res) => {
  const format = String(req.query.format || 'json').toLowerCase();
  if (!['json', 'csv', 'xlsx', 'pdf'].includes(format)) {
    return res.status(400).json({ error: 'Unsupported report format.' });
  }
  const report = await Rep.run(req.params.type, req.query, format !== 'json');
  if (!report) return res.status(404).json({ error: 'Unknown report type.' });
  if (format === 'json') return res.json(report);
  await Rep.send(res, req.params.type, format, report, req.query);
}));

app.get('/api/health', (req, res) => res.json({
  ok: true,
  database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
}));

// Serve the admin frontend after API routes.
app.use(express.static(path.join(ROOT, 'public')));
app.get('/{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(ROOT, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}]`, err);
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large. Maximum size is 25 MB.' : err.message;
    return res.status(400).json({ error: message });
  }
  if (err.name === 'ValidationError' || err.name === 'CastError' || err.name === 'SyntaxError') {
    return res.status(400).json({ error: err.message });
  }
  if (err.code === 11000) return res.status(409).json({ error: 'A record with this value already exists.' });
  res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'An unexpected server error occurred.' : err.message });
});

async function start() {
  validateConfig();
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: Number(process.env.MONGO_TIMEOUT_MS || 10000)
  });
  console.log('MongoDB connected.');

  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  let admin = await M.Admin.findOne({ email });
  if (!admin) {
    admin = await M.Admin.create({
      email,
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)
    });
    console.log(`Initial admin account created for ${email}.`);
  } else {
    console.log(`Admin account found for ${email}. Existing password was not changed.`);
  }

  await seedReferenceData();

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Print Shop Admin running on port ${PORT}`);
});}

async function seedReferenceData() {
  const categoryNames = [
    'DTP and Typing',
    'Photocopy and Printing',
    'Colour Printing',
    'Scanning',
    'Lamination',
    'Spiral Binding',
    'Project and Thesis Work',
    'Graphic Designing',
    'Photo Printing',
    'Online Services'
  ];

  const categories = {};
  for (const [order, name] of categoryNames.entries()) {
    let matches = await M.Category.find({ name }).sort({ createdAt: 1 });
    let category = matches[0];
    if (!category) category = await M.Category.create({ name, order });
    for (const duplicate of matches.slice(1)) {
      await M.Service.updateMany({ category: duplicate._id }, { $set: { category: category._id } });
      await M.Gallery.updateMany({ category: duplicate._id }, { $set: { category: category._id } });
      await M.Category.deleteOne({ _id: duplicate._id });
    }
    categories[name] = category;
  }

  const services = [
    ['Malayalam Typing', 'DTP and Typing', 'Malayalam typing by experienced staff.', 25, 'Per page', '1 day'],
    ['English Typing', 'DTP and Typing', 'English typing by experienced staff.', 20, 'Per page', 'Same day'],
    ['Black & White Photocopy', 'Photocopy and Printing', 'Black & white photocopy by experienced staff.', 1, 'Per copy', 'Same day'],
    ['Colour Printout', 'Colour Printing', 'Colour printout by experienced staff.', 10, 'Per page', 'Same day'],
    ['Document Scanning', 'Scanning', 'Document scanning by experienced staff.', 5, 'Per page', 'Same day'],
    ['A4 Lamination', 'Lamination', 'A4 lamination by experienced staff.', 30, 'Per item', 'Same day'],
    ['Spiral Binding', 'Spiral Binding', 'Spiral binding by experienced staff.', 60, 'Per item', 'Same day'],
    ['Thesis Formatting', 'Project and Thesis Work', 'Thesis formatting by experienced staff.', 1500, 'Per project', '1 week'],
    ['Logo Design', 'Graphic Designing', 'Logo design by experienced staff.', 2000, 'Per project', '3-5 days'],
    ['Passport Photos', 'Photo Printing', 'Passport photos by experienced staff.', 100, 'Per item', 'Same day'],
    ['Online Application', 'Online Services', 'Online application assistance.', 50, 'Per item', 'Same day']
  ];

  const serviceIds = {};
  for (const [name, category, shortDescription, startingPrice, pricingUnit, deliveryTime] of services) {
    let service = await M.Service.findOne({ name });
    if (!service) {
      service = await M.Service.create({
        name,
        category: categories[category]._id,
        shortDescription,
        startingPrice,
        pricingUnit,
        deliveryTime,
        active: true
      });
    }
    serviceIds[name] = service._id;
  }

  const enquiries = [
    ['Anil Kumar', '9847010000', 'Malayalam Typing', 10, 'New', '2026-12-19'],
    ['Meera S', '9847010137', 'English Typing', 17, 'Contacted', '2026-12-17'],
    ['Rahul Nair', '9847010274', 'Black & White Photocopy', 24, 'In Progress', '2026-12-15'],
    ['Fathima B', '9847010411', 'Colour Printout', 31, 'Completed', '2026-12-13'],
    ['Joseph T', '9847010548', 'Document Scanning', 38, 'Rejected', '2026-12-11'],
    ['Divya R', '9847010665', 'A4 Lamination', 45, 'New', '2026-12-09'],
    ['Suresh P', '9847010822', 'Spiral Binding', 52, 'Contacted', '2026-12-07'],
    ['Anu M', '9847010959', 'Thesis Formatting', 59, 'In Progress', '2026-12-05']
  ];

  for (const [customerName, phone, serviceName, pages, status, date] of enquiries) {
    const exists = await M.Enquiry.findOne({ customerName, phone });
    if (!exists) {
      await M.Enquiry.create({
        customerName,
        phone,
        service: serviceIds[serviceName],
        pages,
        status,
        createdAt: new Date(`${date}T10:00:00.000Z`),
        updatedAt: new Date(`${date}T10:00:00.000Z`)
      });
    }
  }

  const gallery = [
    ['College Project Report', 'Project and Thesis Work', 'Completed for a local client.', true],
    ['Wedding Invitation', 'Colour Printing', 'Completed for a local client.', true],
    ['Visiting Card Set', 'Colour Printing', 'Completed for a local client.', true],
    ['Family Photo Prints', 'Photo Printing', 'Completed for a local client.', false]
  ];

  for (const [title, category, description, active] of gallery) {
    const exists = await M.Gallery.findOne({ title });
    if (!exists) {
      await M.Gallery.create({
        title,
        category: categories[category]._id,
        description,
        displayOrder: gallery.findIndex(x => x[0] === title),
        active
      });
    }
  }

  const pricing = [
    ['Black & White Photocopy', 'A4', 'Black & White', 'Single-sided', 1,
      [{ minQty: 100, maxQty: 499, price: 0.8 }, { minQty: 500, maxQty: 999, price: 0.6 }],
      [{ name: 'Urgent', amount: 20 }]],
    ['Colour Printout', 'A3', 'Colour', 'Double-sided', 18,
      [{ minQty: 50, maxQty: 999, price: 15 }],
      []]
  ];

  for (const [serviceName, paperSize, printType, side, perPagePrice, bulk, extras] of pricing) {
    const exists = await M.Pricing.findOne({ service: serviceIds[serviceName], paperSize, printType, side });
    if (!exists) {
      await M.Pricing.create({
        service: serviceIds[serviceName],
        paperSize,
        printType,
        side,
        perPagePrice,
        bulk,
        extras
      });
    }
  }

  console.log('Reference data is ready.');
}

start().catch(error => {
  console.error('Application startup failed:', error.message);
  process.exit(1);
});
