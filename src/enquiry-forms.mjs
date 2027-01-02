/* The three public enquiry forms. The page, the server check and the administrators' list all use this file. */
import { normalizeLeadPhone } from './lead-contact.mjs';

export const ENQUIRY_STATUSES = ['New', 'In progress', 'Closed'];
export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry', 'Outside India'];

const PROGRAMS = ['SPARK', 'CATALYST', 'FUTURE FOUNDATION', 'MAESTRO-CORE', 'MAESTRO-PLUS', 'Not sure yet'];
const SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const grades = required => ({ name: 'grades', label: 'Grades', type: 'checks', options: Array.from({ length: 12 }, (_, i) => String(i + 1)), required });

/* `listLabel` is the shorter name that Admins see. `full` fields take the whole row; the others sit two to a row on a wide screen. */
/* Name, contact number, school and area are required on every form. */
const CONTACT = {
  title: 'Your details', fields: [
    { name: 'person', label: 'Your name', listLabel: 'Name', type: 'text', max: 100, autocomplete: 'name', required: true },
    { name: 'role', label: 'Your role', listLabel: 'Role', type: 'select', options: ['Owner / Correspondent', 'Principal', 'Director', 'Academic coordinator', 'Teacher', 'Parent', 'Other'], required: true },
    { name: 'phone', label: 'Contact number', type: 'tel', max: 20, autocomplete: 'tel', required: true },
    { name: 'email', label: 'Email', type: 'email', max: 254, autocomplete: 'email' },
    { name: 'school', label: 'School name', type: 'text', max: 150, autocomplete: 'organization', required: true },
    { name: 'area', label: 'Area / locality', type: 'text', max: 100, autocomplete: 'address-level3', required: true },
    { name: 'city', label: 'City / town', type: 'text', max: 80, autocomplete: 'address-level2', required: true },
    { name: 'state', label: 'State', type: 'select', options: STATES, autocomplete: 'address-level1', required: true }
  ]
};

export const ENQUIRY_FORMS = {
  sales: {
    path: '/sales-enquiry', title: 'Sales Enquiry', hue: 'blue', icon: 'rupee', button: 'Send sales enquiry',
    intro: 'Programmes, pricing, a demo or a partnership for your school.',
    sections: [{ title: 'What you need', fields: [
      { name: 'programs', label: 'Programmes of interest', type: 'checks', options: PROGRAMS, required: true, full: true },
      { ...grades(false), full: true },
      { name: 'strength', label: 'Approximate number of students', type: 'number', min: 1, maxValue: 100000 },
      { name: 'start', label: 'When would you like to start?', listLabel: 'Wants to start', type: 'select', options: ['As soon as possible', 'Within 3 months', 'Next academic year', 'Just exploring'] },
      { name: 'message', label: 'Anything else we should know?', listLabel: 'Message', type: 'textarea', max: 2000, full: true }
    ] }, CONTACT]
  },
  academic: {
    path: '/academic-enquiry', title: 'Academic Enquiry', hue: 'violet', icon: 'students', button: 'Send academic enquiry',
    intro: 'Curriculum, teacher training, assessments and classroom support.',
    sections: [{ title: 'Your question', fields: [
      { name: 'topic', label: 'What is it about?', listLabel: 'Topic', type: 'select', options: ['Curriculum and lesson plans', 'Teacher training', 'Tests and assessments', 'Books and study material', 'Digital lessons and LMS', 'Academic audit or school visit', 'Other'], required: true, full: true },
      { name: 'subjects', label: 'Subjects', type: 'checks', options: SUBJECTS, full: true },
      { ...grades(false), full: true },
      { name: 'message', label: 'Your question', listLabel: 'Question', type: 'textarea', max: 2000, required: true, full: true }
    ] }, CONTACT]
  },
  samples: {
    path: '/sample-books-request', title: 'Sample Books Request', hue: 'teal', icon: 'catalog', button: 'Request sample books',
    intro: 'Ask for sample books to review, sent to your school.',
    sections: [{ title: 'Books you need', fields: [
      { name: 'subjects', label: 'Subjects', type: 'checks', options: SUBJECTS, required: true, full: true },
      { ...grades(true), full: true },
      { name: 'programs', label: 'Programme', type: 'checks', options: PROGRAMS, full: true },
      { name: 'sets', label: 'Number of sets', type: 'number', min: 1, maxValue: 100, required: true },
      { name: 'needBy', label: 'Needed by', type: 'date' }
    ] }, CONTACT, { title: 'Delivery address', fields: [
      { name: 'address', label: 'Building and street', listLabel: 'Delivery address', type: 'textarea', rows: 2, max: 400, autocomplete: 'street-address', required: true, full: true },
      { name: 'pincode', label: 'PIN code', type: 'pincode', max: 6, autocomplete: 'postal-code', required: true },
      { name: 'message', label: 'Delivery notes', type: 'text', max: 500 }
    ] }]
  }
};
export const isEnquiryType = type => typeof type === 'string' && Object.hasOwn(ENQUIRY_FORMS, type);
export const enquiryFields = type => ENQUIRY_FORMS[type].sections.flatMap(section => section.fields);

const realDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** Cleans the answers and explains each problem. Anything that is not a field of the form is dropped. */
export function checkEnquiry(type, input) {
  const values = {}, errors = {};
  for (const field of enquiryFields(type)) {
    const raw = input?.[field.name];
    if (field.type === 'checks') {
      const chosen = Array.isArray(raw) ? raw : [];
      const kept = field.options.filter(option => chosen.includes(option));
      if (kept.length) values[field.name] = kept;
      else if (field.required) errors[field.name] = 'Choose at least one.';
      continue;
    }
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) {
      if (field.required) errors[field.name] = field.type === 'select' ? 'Choose an option.' : 'Please fill this in.';
      continue;
    }
    let error = '';
    if (field.max && value.length > field.max) error = `Use at most ${field.max} characters.`;
    else if (field.type === 'select' && !field.options.includes(value)) error = 'Choose an option.';
    else if (field.type === 'tel' && (!/^[+\d\s().-]+$/.test(value) || !normalizeLeadPhone(value))) error = 'Enter a valid contact number, for example 98480 12345.';
    else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) error = 'Enter a valid email address.';
    else if (field.type === 'pincode' && !/^[1-9]\d{5}$/.test(value)) error = 'Enter the 6-digit PIN code.';
    else if (field.type === 'date' && !realDate(value)) error = 'Choose a valid date.';
    else if (field.type === 'number' && (!/^\d+$/.test(value) || Number(value) < field.min || Number(value) > field.maxValue))
      error = `Enter a whole number from ${field.min} to ${field.maxValue.toLocaleString('en-IN')}.`;
    if (error) errors[field.name] = error; else values[field.name] = value;
  }
  return { values, errors };
}

/** The answers as [label, text], in the order of the form. */
export const enquiryRows = (type, details) => enquiryFields(type)
  .filter(field => details?.[field.name]?.length)
  .map(field => [field.listLabel || field.label, Array.isArray(details[field.name]) ? details[field.name].join(', ') : String(details[field.name])]);
