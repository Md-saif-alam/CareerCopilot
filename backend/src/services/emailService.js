import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
  port: parseInt(process.env.SMTP_PORT || '2525', 10),
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
});

/**
 * Send an email alert to the user
 * @param {string} to - Destination email address
 * @param {string} subject - Email Subject
 * @param {string} html - HTML Content
 * @returns {Promise<boolean>}
 */
export const sendEmail = async (to, subject, html) => {
  const sender = process.env.SENDER_EMAIL || 'noreply@aicareeragent.com';
  
  // If SMTP configurations are not fully set up, fallback to log to console
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('--- MAIL SIMULATION ---');
    console.log(`From: ${sender}`);
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body:\n${html.replace(/<[^>]*>/g, '')}`); // Strip basic HTML tags for logs
    console.log('-----------------------');
    return true;
  }

  try {
    const info = await transporter.sendMail({
      from: `"AI Career Agent" <${sender}>`,
      to,
      subject,
      html
    });
    console.log(`Email sent: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('Email sending error:', error.message);
    return false;
  }
};
