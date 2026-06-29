import express from 'express';
import { 
  getApplications, 
  createApplication, 
  updateApplicationStatus, 
  triggerAutoApply,
  runAutopilotPipeline,
  approveApplication
} from '../controllers/applicationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getApplications);
router.post('/', protect, createApplication);
router.put('/:id/status', protect, updateApplicationStatus);
router.post('/auto-apply', protect, triggerAutoApply);
router.post('/autopilot/run', protect, runAutopilotPipeline);
router.post('/:id/approve', protect, approveApplication);


export default router;
