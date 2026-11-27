import Item from '../models/Item.js';
import Claim from '../models/Claim.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { saveImage } from '../utils/images.js';
import { scoreMatch } from '../utils/matching.js';
import { notify } from '../utils/notify.js';

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const publicItem = (i) => (i.toObject ? i.toObject() : i);

export const listItems = asyncHandler(async (req, res) => {
  const { type, category, location, status, q, sort = 'newest', mine } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 12, 50);
  const filter = {};
  if (['lost', 'found'].includes(type)) filter.listingType = type;
  if (category) filter.category = String(category);
  if (location) filter.location = new RegExp('^' + esc(location) + '$', 'i');
  if (status) filter.status = String(status);
  if (q) filter.$or = [{ title: new RegExp(esc(q), 'i') }, { description: new RegExp(esc(q), 'i') }];
  if (mine === 'true') {
    // Personal listings need a signed-in user. Never fall back to returning everyone's items.
    if (!req.user) throw new ApiError(401, 'Authentication required to view your own listings');
    filter.reportedBy = req.user._id;
  }
  const sorts = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, date: { eventDate: -1 }, category: { category: 1, createdAt: -1 } };
  const [items, total] = await Promise.all([
    Item.find(filter).sort(sorts[sort] || sorts.newest).skip((page - 1) * limit).limit(limit).populate('reportedBy', 'name'),
    Item.countDocuments(filter),
  ]);
  res.json({ success: true, total, page, pages: Math.ceil(total / limit), items });
});

export const getItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).populate('reportedBy', 'name');
  if (!item) throw new ApiError(404, 'Item not found');
  res.json({ success: true, item });
});

export const getMatches = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found');
  const opposite = item.listingType === 'lost' ? 'found' : 'lost';
  const pool = await Item.find({ listingType: opposite, status: 'open', category: item.category }).limit(100);
  const matches = pool.map((c) => ({ item: c, ...scoreMatch(item, c) })).filter((m) => m.score >= 40).sort((a, b) => b.score - a.score).slice(0, 5);
  res.json({ success: true, disclaimer: 'Suggestions only. A match is not verified ownership.', matches });
});

async function findDuplicates(data, userId) {
  const recent = await Item.find({ reportedBy: userId, listingType: data.listingType, category: data.category }).sort({ createdAt: -1 }).limit(30);
  return recent.map((r) => ({ item: r, ...scoreMatch(data, r) })).filter((m) => m.score >= 70);
}

export const createItem = asyncHandler(async (req, res) => {
  const { title, category, description, location, eventDate, listingType } = req.body;
  const data = { title, category, description, location, eventDate, listingType };
  if (req.body.force !== 'true') {
    const dups = await findDuplicates(data, req.user._id);
    if (dups.length) return res.status(409).json({ success: false, message: 'This looks like a duplicate of one of your existing reports. Resubmit with force=true to continue.', duplicates: dups.map((d) => ({ id: d.item._id, title: d.item.title, score: d.score })) });
  }
  const imageUrl = await saveImage(req.file);
  const item = await Item.create({ ...data, imageUrl, reportedBy: req.user._id });

  // Notify owners of strong opposite-type matches (suggestion only)
  const opposite = listingType === 'lost' ? 'found' : 'lost';
  const pool = await Item.find({ listingType: opposite, status: 'open', category, reportedBy: { $ne: req.user._id } }).limit(100);
  for (const c of pool) {
    const m = scoreMatch(item, c);
    if (m.score >= 60) await notify(c.reportedBy, 'potential_match', `A new ${listingType} report "${item.title}" may match your ${opposite} item "${c.title}" (suggestion only).`);
  }
  res.status(201).json({ success: true, item });
});

const EDITABLE = ['title', 'category', 'description', 'location', 'eventDate'];
const ADMIN_ONLY = ['status'];

export const updateItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found');
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && !item.reportedBy.equals(req.user._id)) throw new ApiError(403, 'You can only edit your own listings');

  const keys = Object.keys(req.body || {});
  const unknown = keys.filter((k) => !EDITABLE.includes(k) && !ADMIN_ONLY.includes(k));
  if (unknown.length) throw new ApiError(400, `These fields cannot be changed: ${unknown.join(', ')}`);
  if (!isAdmin && keys.some((k) => ADMIN_ONLY.includes(k))) throw new ApiError(403, 'Only administrators can change the status');
  if (!keys.length && !req.file) throw new ApiError(400, 'Nothing to update: send at least one field or a new image');
  if (!isAdmin && item.status === 'resolved') throw new ApiError(400, 'A resolved listing can no longer be edited');

  const oldStatus = item.status;
  for (const k of [...EDITABLE, ...(isAdmin ? ADMIN_ONLY : [])]) if (req.body[k] !== undefined) item[k] = req.body[k];
  if (req.file) item.imageUrl = await saveImage(req.file);
  await item.save();
  if (item.status !== oldStatus) await notify(item.reportedBy, 'status_changed', `Status of "${item.title}" changed to ${item.status}.`);
  res.json({ success: true, item });
});

// Accurate totals for the student dashboard (never derived from one page of results).
export const mySummary = asyncHandler(async (req, res) => {
  const [byStatus, byType, claimsByStatus] = await Promise.all([
    Item.aggregate([{ $match: { reportedBy: req.user._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Item.aggregate([{ $match: { reportedBy: req.user._id } }, { $group: { _id: '$listingType', count: { $sum: 1 } } }]),
    Claim.aggregate([{ $match: { claimantId: req.user._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const pick = (rows, k) => rows.find((r) => r._id === k)?.count || 0;
  res.json({ success: true, summary: {
    totalReports: byStatus.reduce((n, r) => n + r.count, 0),
    open: pick(byStatus, 'open'), claimPending: pick(byStatus, 'claim_pending'), resolved: pick(byStatus, 'resolved'),
    lost: pick(byType, 'lost'), found: pick(byType, 'found'),
    claimsTotal: claimsByStatus.reduce((n, r) => n + r.count, 0),
    claimsPending: pick(claimsByStatus, 'pending'), claimsApproved: pick(claimsByStatus, 'approved'), claimsRejected: pick(claimsByStatus, 'rejected'),
  } });
});

export const deleteItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found');
  if (req.user.role !== 'admin' && !item.reportedBy.equals(req.user._id)) throw new ApiError(403, 'You can only delete your own listings');
  await Claim.deleteMany({ itemId: item._id });
  await item.deleteOne();
  res.json({ success: true, message: 'Item deleted' });
});
