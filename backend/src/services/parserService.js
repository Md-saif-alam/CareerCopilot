import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

export const parsePDF = async (buffer) => {
  try {
    const data = await pdfParse(buffer);
    return data.text || '';
  } catch (error) {
    console.error('PDF parsing error:', error.message);
    throw new Error('Failed to parse PDF resume.');
  }
};

export const parseDocx = async (buffer) => {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value || '';
  } catch (error) {
    console.error('Docx parsing error:', error.message);
    throw new Error('Failed to parse Word document resume.');
  }
};

export const parseResume = async (fileBuffer, mimeType) => {
  if (mimeType === 'application/pdf') {
    return parsePDF(fileBuffer);
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || 
    mimeType === 'application/msword'
  ) {
    return parseDocx(fileBuffer);
  } else if (mimeType.startsWith('text/')) {
    return fileBuffer.toString('utf-8');
  } else {
    throw new Error('Unsupported resume format. Please upload PDF, DOCX, or TXT.');
  }
};
