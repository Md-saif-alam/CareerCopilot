import mongoose from 'mongoose';
import connectDB from './config/db.js';
import User from './models/User.js';
import Profile from './models/Profile.js';
import Job from './models/Job.js';
import Application from './models/Application.js';
import Interview from './models/Interview.js';
import AgentLog from './models/AgentLog.js';
import Notification from './models/Notification.js';
import { initializeCollection, upsertDocument } from './services/qdrantService.js';

const seedDatabase = async () => {
  try {
    // 1. Connect and clean MongoDB
    await connectDB();
    console.log('Clearing existing collections...');
    await User.deleteMany({});
    await Profile.deleteMany({});
    await Job.deleteMany({});
    await Application.deleteMany({});
    await Interview.deleteMany({});
    await AgentLog.deleteMany({});
    await Notification.deleteMany({});

    // 2. Initialize Qdrant
    console.log('Initializing Qdrant collections...');
    await initializeCollection();

    // 3. Create default User
    console.log('Creating seed user...');
    const user = await User.create({
      email: 'candidate@example.com',
      password: 'password123'
    });

    // 4. Create seed Profile
    console.log('Creating profile...');
    const profile = await Profile.create({
      userId: user._id,
      personalInfo: {
        name: 'Alex Developer',
        title: 'Full Stack Engineer',
        phone: '555-0199',
        email: 'candidate@example.com',
        location: 'Seattle, WA',
        website: 'https://alexdev.io',
        github: 'https://github.com/alexdev',
        linkedin: 'https://linkedin.com/in/alexdev'
      },
      skills: ['JavaScript', 'TypeScript', 'Node.js', 'Express.js', 'React', 'MongoDB', 'REST APIs', 'Git', 'Docker'],
      experience: [
        {
          company: 'TechWave Corp',
          role: 'Junior Full Stack Engineer',
          location: 'Seattle, WA',
          startDate: 'Jun 2024',
          endDate: 'Present',
          description: 'Responsible for building server-side features in Node.js, managing schema migrations in MongoDB, and implementing user interfaces in React.',
          achievements: [
            'Redesigned checkout page decreasing user cart dropoff rate by 14%',
            'Migrated 5 critical endpoints to Express.js reducing API response latency by 20%'
          ]
        }
      ],
      projects: [
        {
          title: 'E-Commerce Microservice API',
          description: 'Designed a fully containerized inventory microservice architecture utilizing Express and Docker.',
          technologies: ['Node.js', 'Docker', 'MongoDB'],
          githubLink: 'https://github.com/alexdev/ecommerce-api'
        }
      ],
      education: [
        {
          school: 'State University',
          degree: 'Bachelor of Science',
          fieldOfStudy: 'Computer Science',
          startDate: '2020',
          endDate: '2024'
        }
      ],
      careerGoals: {
        preferredRoles: ['Full Stack Engineer', 'Backend Developer'],
        preferredSalary: '$110,000',
        preferredLocations: ['Seattle, WA', 'Remote'],
        remotePreference: 'remote',
        summary: 'Passionate software developer with 2+ years of aggregate experience building web applications. Eager to master backend orchestrations and vector search integrations.'
      },
      atsScore: 78,
      atsSuggestions: [
        'Describe achievements in quantitative metrics.',
        'Detail more experience with Docker container setup.',
        'List target certifications in Cloud deployment.'
      ],
      learningProgress: [
        { skill: 'System Design', status: 'In Progress', resources: ['System Design Primer Github', 'ByteByteGo Course'] },
        { skill: 'Kubernetes', status: 'Not Started', resources: ['Kubernetes Basics Tutorials'] },
        { skill: 'Docker', status: 'Completed', resources: ['Docker official documentation', 'Docker Deep Dive'] }
      ]
    });

    // 5. Index Profile summary in Qdrant (RAG reference)
    console.log('Seeding Qdrant vector elements...');
    const chunkId = `${user._id.toString().slice(0, 18)}999999`;
    await upsertDocument(chunkId, profile.careerGoals.summary, {
      userId: user._id.toString(),
      type: 'resume',
      label: 'Summary'
    });

    // 6. Create seed Jobs
    console.log('Seeding jobs...');
    const jobs = await Job.create([
      {
        userId: user._id,
        title: 'Full Stack Developer',
        company: 'NetScale Innovations',
        salary: '$105,000 - $125,000',
        experienceRequired: '2-4 years',
        skillsRequired: ['Node.js', 'React', 'MongoDB', 'JavaScript'],
        description: 'Seeking a Full Stack Developer to build out dashboard dashboards. You will work on real-time integrations, data visualization, and schema optimization using MongoDB and Express.',
        location: 'Seattle, WA',
        remoteStatus: 'hybrid',
        platform: 'Indeed',
        url: 'https://example.com/jobs/netscale-developer',
        status: 'saved',
        aiRating: 88,
        atsScore: 84,
        rankingReason: 'Matches preferred title, skills match is excellent (React/Node/MongoDB), and matches Seattle location preference.'
      },
      {
        userId: user._id,
        title: 'Node.js Backend Developer',
        company: 'DataStream Systems',
        salary: '$115,000 - $135,000',
        experienceRequired: '3+ years',
        skillsRequired: ['Node.js', 'TypeScript', 'REST APIs', 'Docker'],
        description: 'We are expanding our core backend services. You will design rest APIs, maintain container configurations in Docker, and build robust integration scripts using Node and TypeScript.',
        location: 'Remote',
        remoteStatus: 'remote',
        platform: 'LinkedIn',
        url: 'https://example.com/jobs/datastream-backend',
        status: 'matching',
        aiRating: 92,
        atsScore: 88,
        rankingReason: 'Perfect tech stack match (Node, TS, Docker, REST), matches remote working preference and salary requirements.'
      }
    ]);

    // 7. Create Application tracking record
    console.log('Seeding applications...');
    await Application.create({
      jobId: jobs[0]._id,
      userId: user._id,
      status: 'ready_to_apply',
      coverLetterText: 'Dear NetScale Hiring Team, I am eager to apply for the Full Stack Developer role. My background in JavaScript, React, and MongoDB aligns perfectly...',
      timeline: [
        { status: 'ready_to_apply', description: 'Application initialized by decision agent.' }
      ]
    });

    // 8. Create Interview record
    console.log('Seeding interviews...');
    await Interview.create({
      jobId: jobs[0]._id,
      userId: user._id,
      title: 'Technical Round 1 (System Design)',
      date: new Date(Date.now() + 18 * 60 * 60 * 1000), // 18 hours from now (to trigger scheduler)
      location: 'Zoom Link: https://zoom.us/j/999111222',
      notes: 'Focus on database architecture, indexes, and REST API design patterns.',
      questions: [
        {
          question: 'How do you design database indexes in MongoDB to optimize queries?',
          type: 'technical',
          suggestedAnswer: 'Explain single-field index, compound index, explaining query execution plans with explain(), and avoiding full-collection scans.'
        },
        {
          question: 'Walk us through a complex technical issue you encountered in JavaScript. How did you resolve it?',
          type: 'behavioral',
          suggestedAnswer: 'Use STAR method. Focus on event-loop blocking, memory leak, or callback issues, and using chrome devtools memory profiler.'
        }
      ]
    });

    console.log('Database Seeding Completed Successfully.');
    process.exit(0);
  } catch (error) {
    console.error('Seeding Error:', error.message);
    process.exit(1);
  }
};

seedDatabase();
