import PDFDocument from 'pdfkit';

/**
 * Generates an ATS-friendly PDF resume from a profile object and returns it as a Buffer
 * @param {Object} profile - Profile object from MongoDB
 * @returns {Promise<Buffer>}
 */
export const generateResumePDF = (profile) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        bufferPages: true
      });

      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', err => reject(err));

      const personal = profile.personalInfo || {};
      
      // Header Section
      doc.font('Helvetica-Bold').fontSize(22).fillColor('#111827').text(personal.name || 'Your Name', { align: 'center' });
      doc.font('Helvetica').fontSize(12).fillColor('#4B5563').text(personal.title || 'Professional Title', { align: 'center' });
      
      // Contact details
      const contactInfo = [
        personal.email,
        personal.phone,
        personal.location,
        personal.website,
        personal.linkedin,
        personal.github
      ].filter(Boolean).join('  |  ');
      
      doc.moveDown(0.5);
      doc.font('Helvetica').fontSize(9).fillColor('#6B7280').text(contactInfo, { align: 'center' });
      
      doc.moveDown(1.5);
      
      // Horizontal Line Separator Helper
      const addSeparator = (title) => {
        doc.font('Helvetica-Bold').fontSize(12).fillColor('#1F2937').text(title.toUpperCase());
        doc.moveDown(0.2);
        doc.strokeColor('#D1D5DB').lineWidth(1).moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).stroke();
        doc.moveDown(0.6);
      };

      // Summary Section
      if (profile.careerGoals && profile.careerGoals.summary) {
        addSeparator('Professional Summary');
        doc.font('Helvetica').fontSize(10).fillColor('#374151').lineGap(3)
          .text(profile.careerGoals.summary);
        doc.moveDown(1.5);
      }

      // Experience Section
      if (profile.experience && profile.experience.length > 0) {
        addSeparator('Work Experience');
        profile.experience.forEach(exp => {
          doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827')
            .text(`${exp.role} - ${exp.company}`, { continued: true });
          
          const dateStr = `${exp.startDate || ''} - ${exp.endDate || ''}`;
          doc.font('Helvetica').fontSize(9).fillColor('#4B5563')
            .text(`  (${dateStr})`, { align: 'right' });
          
          doc.moveDown(0.3);
          
          if (exp.description) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#374151').lineGap(2)
              .text(exp.description);
            doc.moveDown(0.3);
          }

          if (exp.achievements && exp.achievements.length > 0) {
            exp.achievements.forEach(ach => {
              doc.font('Helvetica').fontSize(9.5).fillColor('#374151')
                .text(`• ${ach}`, { indent: 15 });
            });
          }
          doc.moveDown(1);
        });
        doc.moveDown(0.5);
      }

      // Projects Section
      if (profile.projects && profile.projects.length > 0) {
        addSeparator('Projects');
        profile.projects.forEach(proj => {
          doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827').text(proj.title);
          
          if (proj.technologies && proj.technologies.length > 0) {
            doc.font('Helvetica-Oblique').fontSize(8.5).fillColor('#4B5563')
              .text(`Technologies: ${proj.technologies.join(', ')}`);
          }
          
          doc.moveDown(0.3);
          if (proj.description) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#374151').lineGap(2)
              .text(proj.description);
          }
          
          const links = [];
          if (proj.githubLink) links.push(`GitHub: ${proj.githubLink}`);
          if (proj.liveLink) links.push(`Live: ${proj.liveLink}`);
          if (links.length > 0) {
            doc.moveDown(0.2);
            doc.font('Helvetica').fontSize(8.5).fillColor('#2563EB').text(links.join('  |  '));
          }
          
          doc.moveDown(1);
        });
        doc.moveDown(0.5);
      }

      // Education Section
      if (profile.education && profile.education.length > 0) {
        addSeparator('Education');
        profile.education.forEach(edu => {
          doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#111827')
            .text(`${edu.degree || ''} in ${edu.fieldOfStudy || ''}`, { continued: true });
          
          const dateStr = `${edu.startDate || ''} - ${edu.endDate || ''}`;
          doc.font('Helvetica').fontSize(9).fillColor('#4B5563')
            .text(`  (${dateStr})`, { align: 'right' });
          
          doc.font('Helvetica').fontSize(9.5).fillColor('#374151').text(edu.school);
          doc.moveDown(0.8);
        });
        doc.moveDown(0.5);
      }

      // Certifications Section
      if (profile.certifications && profile.certifications.length > 0) {
        addSeparator('Certifications');
        profile.certifications.forEach(cert => {
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827')
            .text(cert.name, { continued: true });
          doc.font('Helvetica').fontSize(9).fillColor('#4B5563')
            .text(` - ${cert.issuer || ''} (${cert.date || ''})`);
          doc.moveDown(0.5);
        });
        doc.moveDown(0.5);
      }

      // Skills Section
      if (profile.skills && profile.skills.length > 0) {
        addSeparator('Skills');
        doc.font('Helvetica').fontSize(9.5).fillColor('#374151').lineGap(4)
          .text(profile.skills.join(', '));
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};
