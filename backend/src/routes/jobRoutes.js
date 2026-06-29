import express from 'express';
import { getJobs, getJobById, createJob, updateJobStatus, searchJobs } from '../controllers/jobController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getJobs);
router.get('/:id', protect, getJobById);
router.post('/', protect, createJob);
router.put('/:id/status', protect, updateJobStatus);
router.post('/search', protect, searchJobs);

export default router;
