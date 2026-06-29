import express from 'express';
import { 
  careerCoachChat, 
  triggerSupervisor,
  optimizeUserResume, 
  getResumePDF, 
  getSkillGapAnalysis, 
  getDashboardAnalytics 
} from '../controllers/agentController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/chat', protect, careerCoachChat);
router.post('/supervisor', protect, triggerSupervisor);
router.post('/resume/optimize', protect, optimizeUserResume);
router.get('/resume/download', protect, getResumePDF);
router.get('/skill-gap', protect, getSkillGapAnalysis);
router.get('/dashboard/analytics', protect, getDashboardAnalytics);


export default router;
