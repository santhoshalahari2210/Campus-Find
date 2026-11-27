import { Router } from 'express';
import { publicStats } from '../controllers/statsController.js';

const r = Router();
r.get('/public', publicStats);
export default r;
