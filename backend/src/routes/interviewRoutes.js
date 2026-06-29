import express from 'express';
import { getInterviews, createInterview, prepareInterview, updateInterview } from '../controllers/interviewController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getInterviews);
router.post('/', protect, createInterview);
router.post('/:id/prepare', protect, prepareInterview);
router.put('/:id', protect, updateInterview);

export default router;
