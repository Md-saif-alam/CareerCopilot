import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Profile from '../models/Profile.js';
import { generateResumePDF } from '../services/pdfService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Runs browser automation to apply for a job
 * @param {string} userId - User Mongoose ID
 * @param {Object} job - Job document
 * @param {string} coverLetterText - Generated cover letter text
 * @returns {Promise<{success: boolean, message?: string, error?: string}>}
 */
export const runBrowserAutomation = async (userId, job, coverLetterText) => {
  let browser;
  try {
    const profile = await Profile.findOne({ userId });
    if (!profile) throw new Error('User profile not found for browser automation');

    const name = profile.personalInfo.name || 'John Doe';
    const email = profile.personalInfo.email || 'john.doe@example.com';
    const phone = profile.personalInfo.phone || '1234567890';

    console.log(`[Browser Automation] Launching browser to apply for ${job.title} at ${job.company}`);
    
    // Launch headless chromium
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Navigate to target URL
    // If URL is empty or invalid, navigate to a local test application page or simulator page
    let url = job.url;
    if (!url || !url.startsWith('http')) {
      // Use our backend server local application simulator for demo purposes
      url = `http://127.0.0.1:${process.env.PORT || 5000}/simulator.html`;
    }

    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    console.log(`[Browser Automation] Navigated to ${url}`);

    // Generate a temporary PDF resume to upload
    const pdfBuffer = await generateResumePDF(profile);
    const tempResumePath = path.join(__dirname, `../../temp_resume_${userId}.pdf`);
    fs.writeFileSync(tempResumePath, pdfBuffer);

    // 2. Perform intelligent form filling
    // Find name inputs
    const nameSelectors = ['input[name*="name" i]', 'input[id*="name" i]', 'input[placeholder*="name" i]'];
    for (const sel of nameSelectors) {
      if (await page.locator(sel).count() > 0) {
        await page.fill(sel, name);
        break;
      }
    }

    // Find email inputs
    const emailSelectors = ['input[type="email"]', 'input[name*="email" i]', 'input[id*="email" i]'];
    for (const sel of emailSelectors) {
      if (await page.locator(sel).count() > 0) {
        await page.fill(sel, email);
        break;
      }
    }

    // Find phone inputs
    const phoneSelectors = ['input[type="tel"]', 'input[name*="phone" i]', 'input[name*="mobile" i]', 'input[id*="phone" i]'];
    for (const sel of phoneSelectors) {
      if (await page.locator(sel).count() > 0) {
        await page.fill(sel, phone);
        break;
      }
    }

    // Find cover letter inputs
    const clSelectors = ['textarea[name*="cover" i]', 'textarea[id*="cover" i]', 'textarea[placeholder*="cover" i]', 'textarea[name*="letter" i]'];
    for (const sel of clSelectors) {
      if (await page.locator(sel).count() > 0) {
        await page.fill(sel, coverLetterText);
        break;
      }
    }

    // Upload resume
    const fileSelectors = ['input[type="file"]', 'input[name*="resume" i]', 'input[id*="resume" i]', 'input[name*="cv" i]'];
    for (const sel of fileSelectors) {
      if (await page.locator(sel).count() > 0) {
        await page.setInputFiles(sel, tempResumePath);
        console.log('[Browser Automation] Uploaded PDF resume.');
        break;
      }
    }

    // Wait a brief moment to simulate human behavior
    await page.waitForTimeout(2000);

    // Capture screenshot of filled application
    const screenshotDir = path.join(__dirname, '../../frontend/assets/screenshots');
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
    const screenshotPath = path.join(screenshotDir, `app_${job._id}.png`);
    await page.screenshot({ path: screenshotPath });

    // Submit the form
    const submitSelectors = ['button[type="submit"]', 'input[type="submit"]', 'button:has-text("Apply")', 'button:has-text("Submit")'];
    let submitted = false;
    for (const sel of submitSelectors) {
      if (await page.locator(sel).count() > 0) {
        await page.click(sel);
        submitted = true;
        console.log('[Browser Automation] Clicked submit button.');
        break;
      }
    }

    // Wait for submission completion or redirection
    await page.waitForTimeout(3000);

    // Clean up temporary resume file
    if (fs.existsSync(tempResumePath)) {
      fs.unlinkSync(tempResumePath);
    }

    await browser.close();

    return {
      success: true,
      message: submitted ? 'Application submitted successfully via browser automation!' : 'Form fields filled, but submit button not found.'
    };
  } catch (error) {
    console.error('[Browser Automation Error]:', error.message);
    if (browser) await browser.close();
    return {
      success: false,
      error: error.message
    };
  }
};
