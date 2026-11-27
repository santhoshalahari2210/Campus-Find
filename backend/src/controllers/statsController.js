import Item from '../models/Item.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Public, anonymous totals for the home page. Counts only: no names, emails or claim data.
export const publicStats = asyncHandler(async (req, res) => {
  const [total, lost, found, resolved] = await Promise.all([
    Item.countDocuments(), Item.countDocuments({ listingType: 'lost' }), Item.countDocuments({ listingType: 'found' }), Item.countDocuments({ status: 'resolved' }),
  ]);
  res.json({ success: true, stats: { total, lost, found, resolved } });
});
