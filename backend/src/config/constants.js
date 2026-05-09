module.exports = {
  ROLES: {
    ADMIN: 'admin',
    SECRETARIAT: 'secretariat',
    CHAIR: 'chair',
    DELEGATE: 'delegate',
  },
  REGISTRATION_STATUS: {
    PENDING: 'pending',
    ACADEMIC_TEST: 'academic_test',
    UNDER_REVIEW: 'under_review',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected',
    WAITLISTED: 'waitlisted',
    CANCELLED: 'cancelled',
  },
  CONFERENCE_STATUS: {
    DRAFT: 'draft',
    OPEN: 'open',
    ONGOING: 'ongoing',
    FINISHED: 'finished',
    CANCELLED: 'cancelled',
  },
  TEST_STATUS: {
    NOT_STARTED: 'not_started',
    IN_PROGRESS: 'in_progress',
    SUBMITTED: 'submitted',
    GRADED: 'graded',
  },
  STATUS_FLOW: {
    pending: ['academic_test', 'under_review', 'rejected', 'cancelled'],
    academic_test: ['under_review', 'rejected', 'cancelled'],
    under_review: ['accepted', 'rejected', 'waitlisted', 'cancelled'],
    accepted: ['cancelled'],
    rejected: ['pending'],
    waitlisted: ['accepted', 'rejected', 'cancelled'],
    cancelled: ['pending'],
  },
  FILE_CATEGORIES: ['background_guide', 'rules', 'resolution', 'template', 'announcement', 'other'],
  JWT_SECRET: process.env.JWT_SECRET || 'mun-conference-secret-key-2024',
  JWT_EXPIRES_IN: '24h',
  UPLOAD_DIR: require('path').join(__dirname, '..', '..', 'uploads'),
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
};
