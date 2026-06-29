import Interview from '../models/Interview.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { sendEmail } from '../services/emailService.js';

/**
 * Checks all scheduled interviews, sends email alerts for interviews in the next 24 hours,
 * and creates system notifications in the database.
 */
export const checkAndScheduleReminders = async () => {
  try {
    const oneDayFromNow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const now = new Date();

    // Find interviews occurring in the next 24 hours that haven't had reminders sent
    const interviews = await Interview.find({
      date: { $gte: now, $lte: oneDayFromNow },
      remindersSent: false
    }).populate('jobId');

    console.log(`[Interview Scheduler] Found ${interviews.length} upcoming interviews requiring reminders.`);

    for (const interview of interviews) {
      const user = await User.findById(interview.userId);
      if (!user) continue;

      const job = interview.jobId || { title: 'Role', company: 'Company' };
      const dateString = new Date(interview.date).toLocaleString();

      const message = `Reminder: Your interview "${interview.title}" for ${job.title} at ${job.company} is scheduled for ${dateString}. Location: ${interview.location || 'N/A'}`;

      // 1. Send email notification
      const emailSubject = `Upcoming Interview Reminder: ${job.company} - ${interview.title}`;
      const emailHtml = `
        <h3>Interview Reminder</h3>
        <p>Hello,</p>
        <p>This is a reminder that you have an upcoming interview scheduled:</p>
        <ul>
          <li><strong>Role:</strong> ${job.title}</li>
          <li><strong>Company:</strong> ${job.company}</li>
          <li><strong>Round:</strong> ${interview.title}</li>
          <li><strong>Date/Time:</strong> ${dateString}</li>
          <li><strong>Location/Link:</strong> ${interview.location || 'Online'}</li>
        </ul>
        <p>Best of luck with your preparation!</p>
        <p>Sincerely,<br/>AI Career Agent</p>
      `;

      await sendEmail(user.email, emailSubject, emailHtml);

      // 2. Log in Notification database
      await Notification.create({
        userId: user._id,
        message,
        type: 'both'
      });

      // 3. Mark reminder as sent
      interview.remindersSent = true;
      await interview.save();
      
      console.log(`[Interview Scheduler] Reminder sent successfully to ${user.email} for interview ${interview._id}`);
    }
  } catch (error) {
    console.error('[Interview Scheduler Error]:', error.message);
  }
};
