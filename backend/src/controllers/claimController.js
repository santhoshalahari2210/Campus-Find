import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';

// Claims follow one workflow: a student claims a FOUND item that is still open or already has pending claims.
export const createClaim = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.body.itemId);
  if (!item) throw new ApiError(404, 'Item not found');
  if (item.listingType !== 'found') throw new ApiError(400, 'Only found items can be claimed. If you found this lost item, report it as found instead.');
  if (item.status === 'resolved') throw new ApiError(400, 'This item has already been resolved');
  if (item.reportedBy.equals(req.user._id)) throw new ApiError(400, 'You cannot claim your own listing');
  if (await Claim.exists({ itemId: item._id, claimantId: req.user._id })) throw new ApiError(409, 'You have already submitted a claim for this item');

  const { ownershipExplanation, identifyingDetails, supportingInfo } = req.body;
  const claim = await Claim.create({ itemId: item._id, claimantId: req.user._id, ownershipExplanation, identifyingDetails, supportingInfo }); // unique index also blocks a simultaneous duplicate (409)
  await Item.updateOne({ _id: item._id, status: 'open' }, { status: 'claim_pending' }); // atomic: only moves open -> claim_pending
  await notify(req.user._id, 'claim_submitted', `Your claim for "${item.title}" was submitted and is awaiting review.`);
  await notify(item.reportedBy, 'status_changed', `Someone submitted a claim on "${item.title}". An admin will review it.`);
  res.status(201).json({ success: true, claim });
});

export const myClaims = asyncHandler(async (req, res) => {
  const claims = await Claim.find({ claimantId: req.user._id }).sort({ createdAt: -1 }).populate('itemId', 'title category imageUrl status listingType');
  res.json({ success: true, claims });
});

// Only the claimant or an admin may read a claim: evidence is never shown to other students.
export const getClaim = asyncHandler(async (req, res) => {
  const claim = await Claim.findById(req.params.id).populate('itemId', 'title category imageUrl status listingType').populate('claimantId', 'name');
  if (!claim) throw new ApiError(404, 'Claim not found');
  if (req.user.role !== 'admin' && !claim.claimantId._id.equals(req.user._id)) throw new ApiError(403, 'Not allowed to view this claim');
  res.json({ success: true, claim });
});
