import { Router } from 'express';
import { body, param } from 'express-validator';
import { createClaim, myClaims, getClaim } from '../controllers/claimController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
const r = Router();
r.use(protect);
r.post('/', [
  body('itemId').isMongoId().withMessage('Invalid item id'),
  body('ownershipExplanation').trim().isLength({ min: 20, max: 1500 }).withMessage('Explain ownership in 20-1500 characters').escape(),
  body('identifyingDetails').trim().isLength({ min: 3, max: 500 }).withMessage('Provide identifying details').escape(),
  body('supportingInfo').optional().trim().isLength({ max: 500 }).escape(),
], validate, createClaim);
r.get('/my', myClaims);
r.get('/:id', param('id').isMongoId().withMessage('Invalid claim id'), validate, getClaim);
export default r;
