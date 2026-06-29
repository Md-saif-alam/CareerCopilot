import openai from '../config/openai.js';
import { chromium } from 'playwright';
import https from 'https';

const postJson = (url, body) => {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const postData = JSON.stringify(body);
    
    const req = https.request({
      hostname: urlObj.hostname,
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          statusText: res.statusMessage,
          json: async () => JSON.parse(data)
        });
      });
    });

    req.on('error', (err) => reject(err));
    req.write(postData);
    req.end();
  });
};

/**
 * Plans the job search strategy and executes the job search
 * @param {string} userId - User ID
 * @param {Object} profile - User profile document
 * @returns {Promise<Array>} List of found jobs
 */
export const runJobSearchWorkflow = async (userId, profile) => {
  // 1. Job Search Planning Agent: Analyze profile to formulate search queries
  const planPrompt = `
    You are a Job Search Planning Agent.
    Analyze this user's profile and create an optimal job search strategy.
    
    User Title: "${profile.personalInfo?.title}"
    Skills: ${JSON.stringify(profile.skills)}
    Locations Preferred: ${JSON.stringify(profile.careerGoals?.preferredLocations || [])}
    Remote Preference: "${profile.careerGoals?.remotePreference}"

    Formulate:
    1. List of 3 target Job Titles.
    2. List of 5 search query keyword strings.
    3. Suggested Experience Level (e.g. Entry, Mid, Senior).

    Format output as a valid JSON object:
    {
      "targetTitles": ["string"],
      "searchKeywords": ["string"],
      "experienceLevel": "string"
    }
  `;

  let searchStrategy = {
    targetTitles: [profile.personalInfo?.title || 'Software Engineer'],
    searchKeywords: [profile.personalInfo?.title || 'Software Engineer', 'Node.js', 'React'],
    experienceLevel: 'Mid'
  };

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: planPrompt }],
      response_format: { type: 'json_object' }
    });
    searchStrategy = JSON.parse(response.choices[0].message.content.trim());
    console.log(`[Job Search Planner] Created search strategy:`, searchStrategy);
  } catch (error) {
    console.error('Job Search Planning Agent Error:', error.message);
  }

  // 2. Job Search Agent: Scrapes Jora and We Work Remotely using Playwright
  let rawScrapedData = '';
  let browser;
  let scrapeSuccessful = false;

  try {
    console.log('[Job Search Agent] Launching Playwright browser...');
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
    const page = await context.newPage();

    // Search the top 2 planned keywords
    const keywords = searchStrategy.searchKeywords.slice(0, 2);
    for (const kw of keywords) {
      // Crawl Jora
      const joraUrl = `https://us.jora.com/j?q=${encodeURIComponent(kw)}`;
      console.log(`[Job Search Agent] Crawling Jora for "${kw}": ${joraUrl}`);
      try {
        await page.goto(joraUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForTimeout(2000);
        
        const pageTitle = await page.title();
        const innerText = await page.locator('body').innerText();
        const links = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('a')).map(a => ({
            text: a.innerText.replace(/\s+/g, ' ').trim(),
            href: a.href
          })).filter(l => {
            return l.href && 
                   l.href.startsWith('http') && 
                   l.text.length > 5 &&
                   (l.href.includes('/job/') || l.href.includes('/j/') || l.href.includes('/remote-jobs/'));
          });
        });

        console.log(`[Job Search Agent] Jora crawl completed. Title: "${pageTitle}", Text length: ${innerText.length}, Links found: ${links.length}`);

        const isJoraBlocked = pageTitle.toLowerCase().includes('cloudflare') || 
                              pageTitle.toLowerCase().includes('captcha') || 
                              pageTitle.toLowerCase().includes('access denied') ||
                              (pageTitle.toLowerCase().includes('making job search easier') && innerText.length < 1000);

        if (!isJoraBlocked && innerText.length > 1500 && links.length > 0) {
          scrapeSuccessful = true;
        }

        rawScrapedData += `\n=== SOURCE: Jora | KEYWORD: ${kw} ===\n`;
        rawScrapedData += `TEXT CONTENT:\n${innerText.slice(0, 6000)}\n`;
        rawScrapedData += `LINKS AVAILABLE:\n${JSON.stringify(links.slice(0, 80), null, 2)}\n`;
      } catch (err) {
        console.error(`[Job Search Agent] Jora crawl failed for "${kw}":`, err.message);
      }

      // Crawl We Work Remotely
      const wwrUrl = `https://weworkremotely.com/remote-jobs/search?term=${encodeURIComponent(kw)}`;
      console.log(`[Job Search Agent] Crawling We Work Remotely for "${kw}": ${wwrUrl}`);
      try {
        await page.goto(wwrUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForTimeout(2000);
        
        const pageTitle = await page.title();
        const innerText = await page.locator('body').innerText();
        const links = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('a')).map(a => ({
            text: a.innerText.replace(/\s+/g, ' ').trim(),
            href: a.href
          })).filter(l => {
            return l.href && 
                   l.href.startsWith('http') && 
                   l.text.length > 5 &&
                   (l.href.includes('/job/') || l.href.includes('/j/') || l.href.includes('/remote-jobs/'));
          });
        });

        console.log(`[Job Search Agent] WWR crawl completed. Title: "${pageTitle}", Text length: ${innerText.length}, Links found: ${links.length}`);

        const isWwrBlocked = pageTitle.toLowerCase().includes('cloudflare') || 
                             pageTitle.toLowerCase().includes('captcha') || 
                             pageTitle.toLowerCase().includes('access denied') ||
                             pageTitle.toLowerCase().includes('just a moment');

        if (!isWwrBlocked && innerText.length > 1500 && links.length > 0) {
          scrapeSuccessful = true;
        }

        rawScrapedData += `\n=== SOURCE: We Work Remotely | KEYWORD: ${kw} ===\n`;
        rawScrapedData += `TEXT CONTENT:\n${innerText.slice(0, 6000)}\n`;
        rawScrapedData += `LINKS AVAILABLE:\n${JSON.stringify(links.slice(0, 80), null, 2)}\n`;
      } catch (err) {
        console.error(`[Job Search Agent] WWR crawl failed for "${kw}":`, err.message);
      }
    }
  } catch (err) {
    console.error('[Job Search Agent] Playwright launching exception:', err.message);
  } finally {
    if (browser) {
      await browser.close();
      console.log('[Job Search Agent] Playwright browser closed.');
    }
  }

  // If scraper was blocked or returned no data, attempt Tavily fallback
  if (!scrapeSuccessful || !rawScrapedData.trim()) {
    const apiKey = process.env.TAVILY_API_KEY;
    if (apiKey) {
      console.log('[Job Search Agent] Headless scraper was blocked or returned no data. Triggering Tavily API fallback...');
      const keywords = searchStrategy.searchKeywords.slice(0, 3);
      for (const kw of keywords) {
        console.log(`[Job Search Agent] Querying Tavily for: "${kw}"`);
        try {
          const tavilyRes = await postJson('https://api.tavily.com/search', {
            api_key: apiKey,
            query: `${kw} job openings active listings`,
            search_depth: 'basic',
            max_results: 5
          });
          if (tavilyRes.ok) {
            const tavilyData = await tavilyRes.json();
            if (tavilyData.results && tavilyData.results.length > 0) {
              rawScrapedData += `\n=== SOURCE: Tavily Search | KEYWORD: ${kw} ===\n`;
              tavilyData.results.forEach(res => {
                rawScrapedData += `TITLE: ${res.title}\nURL: ${res.url}\nCONTENT: ${res.content}\n\n`;
              });
            }
          } else {
            console.error(`[Job Search Agent] Tavily request failed: ${tavilyRes.status} ${tavilyRes.statusText}`);
          }
        } catch (err) {
          console.error(`[Job Search Agent] Tavily API error for "${kw}":`, err.message);
        }
      }
    } else {
      console.warn('[Job Search Agent] Playwright scraper was blocked, and no TAVILY_API_KEY is defined in .env.');
    }
  }

  // 3. Extractor Agent: Use OpenAI to parse the unstructured raw scraped page data
  if (!rawScrapedData.trim()) {
    console.log('[Job Search Agent] No scraped data retrieved. Falling back to default list.');
    return getDefaultMockJobs();
  }

  const parserPrompt = `
    You are a Job Search Extractor Agent.
    Below is the raw text content and links list from live job board search results pages.
    Extract a list of at most 8 active job postings that fit the candidate's target profile.
    
    Candidate Skills:
    ${JSON.stringify(profile.skills)}

    Raw Scraped Content:
    ${rawScrapedData}

    Instructions:
    1. Identify real job postings mentioned in the text.
    2. Map the correct absolute URL. For job postings from "Jora" or "We Work Remotely" sources, map the correct URL from the "LINKS AVAILABLE" list. For job postings from "Tavily Search" sources, use the URL provided directly next to the job in the "Tavily Search" text section (e.g., URL: https://...). If no matching URL is found in either section, fallback to the source home URL (e.g., 'https://us.jora.com' or 'https://weworkremotely.com').
    3. Ensure descriptions are high-fidelity, representing a complete job description (3-4 paragraphs or lists).
    Format output as a valid JSON object:
    {
      "jobs": [
        {
          "title": "string",
          "company": "string",
          "salary": "string (e.g. $100k - $130k or 'N/A' if not listed)",
          "experienceRequired": "string (e.g. 2+ years)",
          "skillsRequired": ["string"],
          "description": "string",
          "location": "string",
          "remoteStatus": "remote | hybrid | onsite",
          "platform": "Jora | We Work Remotely",
          "url": "string (valid absolute URL mapped from the scraped links)"
        }
      ]
    }
  `;

  try {
    console.log('[Job Search Agent] Parsing scraped results with OpenAI...');
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: parserPrompt }],
      response_format: { type: 'json_object' }
    });

    const parsed = JSON.parse(response.choices[0].message.content.trim());
    return Array.isArray(parsed) ? parsed : (parsed.jobs || Object.values(parsed)[0] || []);
  } catch (error) {
    console.error('Job Search Extractor Agent Error:', error.message);
    return getDefaultMockJobs();
  }
};

const getDefaultMockJobs = () => {
  return [
    {
      title: 'Full Stack Engineer',
      company: 'InnovateTech Solutions',
      salary: '$100,000 - $130,000',
      experienceRequired: '3+ years',
      skillsRequired: ['Node.js', 'React', 'MongoDB', 'Express', 'JavaScript'],
      description: 'We are seeking a talented Full Stack Engineer to join our growing team. You will be responsible for building robust APIs in Node.js, designing modern UI interfaces in React, and optimizing our MongoDB databases.',
      location: 'New York, NY',
      remoteStatus: 'hybrid',
      platform: 'Jora',
      url: 'https://us.jora.com'
    },
    {
      title: 'Backend Developer',
      company: 'CloudSphere Services',
      salary: '$110,000 - $140,000',
      experienceRequired: '4+ years',
      skillsRequired: ['Node.js', 'Express', 'MongoDB', 'Qdrant', 'Docker'],
      description: 'Join CloudSphere to architect scalable backend systems. The role involves designing microservices, implementing vector search search systems with Qdrant, and packaging deployments with Docker.',
      location: 'San Francisco, CA',
      remoteStatus: 'remote',
      platform: 'We Work Remotely',
      url: 'https://weworkremotely.com'
    }
  ];
};
