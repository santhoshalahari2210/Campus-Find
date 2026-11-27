import Item from '../models/Item.js';
import Claim from '../models/Claim.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';

export const stats = asyncHandler(async (req, res) => {
  const [total, lost, found, resolved, users, claimRows, byCategory, byStatus, perDay] = await Promise.all([
    Item.countDocuments(), Item.countDocuments({ listingType: 'lost' }), Item.countDocuments({ listingType: 'found' }),
    Item.countDocuments({ status: 'resolved' }), User.countDocuments(),
    Claim.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Item.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Item.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Item.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 14 * 86400000) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);
  const c = (k) => claimRows.find((r) => r._id === k)?.count || 0;
  res.json({ success: true, stats: { total, lost, found, resolved, users, pendingClaims: c('pending'), approvedClaims: c('approved'), rejectedClaims: c('rejected'), byCategory, byStatus, perDay } });
});

export const listClaims = asyncHandler(async (req, res) => {
  const filter = ['pending', 'approved', 'rejected'].includes(req.query.status) ? { status: req.query.status } : {};
  const claims = await Claim.find(filter).sort({ createdAt: -1 }).limit(200).populate('itemId', 'title category imageUrl status listingType').populate('claimantId', 'name email');
  res.json({ success: true, claims });
});

// Consistency strategy (works on standalone MongoDB and Atlas, no transaction required):
// every state change is a conditional atomic update, so two admins acting at once cannot both succeed.
export const reviewClaim = asyncHandler(async (req, res) => {
  const { status, adminNote = '' } = req.body;
  const claim = await Claim.findById(req.params.id).populate('itemId');
  if (!claim) throw new ApiError(404, 'Claim not found');
  const item = claim.itemId;
  if (!item) throw new ApiError(409, 'The item for this claim no longer exists');
  if (claim.status !== 'pending') throw new ApiError(409, 'This claim has already been reviewed');

  const reviewed = { status, adminNote, reviewedBy: req.user._id, reviewedAt: new Date() };
  let updated;

  if (status === 'approved') {
    if (item.listingType !== 'found') throw new ApiError(409, 'Only claims on found items can be approved');
    // 1) Atomically take the item: succeeds for exactly one approval.
    const locked = await Item.findOneAndUpdate({ _id: item._id, status: { $in: ['open', 'claim_pending'] } }, { status: 'resolved' }, { new: false });
    if (!locked) throw new ApiError(409, 'This item is already resolved, so another claim cannot be approved');
    // 2) Atomically approve this claim only if it is still pending.
    try {
      updated = await Claim.findOneAndUpdate({ _id: claim._id, status: 'pending' }, reviewed, { new: true });
    } catch (err) { updated = null; if (err.code !== 11000) { await Item.updateOne({ _id: item._id }, { status: locked.status }); throw err; } }
    if (!updated) { await Item.updateOne({ _id: item._id }, { status: locked.status }); throw new ApiError(409, 'This claim was already reviewed by someone else'); }
    // 3) Close competing pending claims and tell their owners.
    const rivals = await Claim.find({ itemId: item._id, _id: { $ne: claim._id }, status: 'pending' }).select('claimantId');
    if (rivals.length) {
      await Claim.updateMany({ _id: { $in: rivals.map((r) => r._id) }, status: 'pending' }, { status: 'rejected', adminNote: 'Another claim for this item was approved.', reviewedBy: req.user._id, reviewedAt: new Date() });
      await Promise.all(rivals.map((r) => notify(r.claimantId, 'claim_rejected', `Your claim for "${item.title}" was closed because another claim was approved.`)));
    }
    await notify(updated.claimantId, 'claim_approved', `Your claim for "${item.title}" was approved.${adminNote ? ' Note: ' + adminNote : ''}`);
    await notify(item.reportedBy, 'status_changed', `"${item.title}" has been marked resolved.`);
  } else {
    updated = await Claim.findOneAndUpdate({ _id: claim._id, status: 'pending' }, reviewed, { new: true });
    if (!updated) throw new ApiError(409, 'This claim was already reviewed by someone else');
    if (!(await Claim.exists({ itemId: item._id, status: 'pending' }))) await Item.updateOne({ _id: item._id, status: 'claim_pending' }, { status: 'open' });
    await notify(updated.claimantId, 'claim_rejected', `Your claim for "${item.title}" was rejected.${adminNote ? ' Note: ' + adminNote : ''}`);
  }
  const fresh = await Claim.findById(updated._id).populate('itemId', 'title category imageUrl status listingType').populate('claimantId', 'name email');
  res.json({ success: true, claim: fresh });
});

export const listAllItems = asyncHandler(async (req, res) => {
  const items = await Item.find().sort({ createdAt: -1 }).limit(300).populate('reportedBy', 'name email');
  res.json({ success: true, items });
});
