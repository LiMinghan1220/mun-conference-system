import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  }
)

export default api

// Auth
export const authAPI = {
  login: (data: { username: string; password: string }) => api.post('/auth/login', data),
  register: (data: Record<string, string>) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
  updateMe: (data: Record<string, string>) => api.put('/auth/me', data),
}

// Conferences
export const conferencesAPI = {
  list: (params?: Record<string, string>) => api.get('/conferences', { params }),
  get: (id: number) => api.get(`/conferences/${id}`),
  create: (data: Record<string, unknown>) => api.post('/conferences', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/conferences/${id}`, data),
  delete: (id: number) => api.delete(`/conferences/${id}`),
}

// Committees
export const committeesAPI = {
  list: (params?: Record<string, string>) => api.get('/committees', { params }),
  get: (id: number) => api.get(`/committees/${id}`),
  create: (data: Record<string, unknown>) => api.post('/committees', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/committees/${id}`, data),
  delete: (id: number) => api.delete(`/committees/${id}`),
  addChair: (id: number, data: { user_id: number; chair_role: string }) => api.post(`/committees/${id}/chairs`, data),
  removeChair: (id: number, userId: number) => api.delete(`/committees/${id}/chairs/${userId}`),
  getCountries: (id: number) => api.get(`/committees/${id}/countries`),
  addCountries: (id: number, countryIds: number[]) => api.post(`/committees/${id}/countries`, { country_ids: countryIds }),
  removeCountry: (id: number, countryId: number) => api.delete(`/committees/${id}/countries/${countryId}`),
}

// Registrations
export const registrationsAPI = {
  list: (params?: Record<string, string>) => api.get('/registrations', { params }),
  get: (id: number) => api.get(`/registrations/${id}`),
  create: (data: Record<string, unknown>) => api.post('/registrations', data),
  updateStatus: (id: number, data: { status: string; review_notes?: string }) => api.put(`/registrations/${id}/status`, data),
}

// Tests
export const testsAPI = {
  list: (params?: Record<string, string>) => api.get('/tests', { params }),
  get: (id: number) => api.get(`/tests/${id}`),
  assign: (data: { registration_id: number; committee_id: number }) => api.post('/tests/assign', data),
  start: (id: number) => api.post(`/tests/${id}/start`),
  submit: (id: number, answers: { id: number; answer: string }[]) => api.put(`/tests/${id}/submit`, { answers }),
  grade: (id: number, answers: { id: number; is_correct: boolean; score: number }[]) => api.put(`/tests/${id}/grade`, { answers }),
  getQuestions: (params?: Record<string, string>) => api.get('/tests/questions', { params }),
  createQuestion: (data: Record<string, unknown>) => api.post('/tests/questions', data),
  updateQuestion: (id: number, data: Record<string, unknown>) => api.put(`/tests/questions/${id}`, data),
  deleteQuestion: (id: number) => api.delete(`/tests/questions/${id}`),
}

// Countries
export const countriesAPI = {
  list: (params?: Record<string, string>) => api.get('/countries', { params }),
  createBatch: (countries: { name: string; name_en?: string; flag_emoji?: string }[]) => api.post('/countries', { countries }),
  getAssignments: (params?: Record<string, string>) => api.get('/countries/assignments', { params }),
  assign: (data: Record<string, unknown>) => api.post('/countries/assign', data),
  assignChair: (data: Record<string, unknown>) => api.post('/countries/assign-chair', data),
  assignBatch: (assignments: Record<string, unknown>[]) => api.post('/countries/assign-batch', { assignments }),
  unassign: (id: number) => api.delete(`/countries/assignments/${id}`),
}

// Files
export const filesAPI = {
  list: (params?: Record<string, string>) => api.get('/files', { params }),
  upload: (formData: FormData) => api.post('/files', formData, { timeout: 120000 }),
  downloadUrl: (id: number) => `/api/files/download/${id}`,
  delete: (id: number) => api.delete(`/files/${id}`),
}

// Notifications
export const notificationsAPI = {
  list: (params?: Record<string, string>) => api.get('/notifications', { params }),
  markRead: (id: number) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
}

// Announcements
export const announcementsAPI = {
  list: (params?: Record<string, string>) => api.get('/announcements', { params }),
  create: (data: Record<string, unknown>) => api.post('/announcements', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/announcements/${id}`, data),
  delete: (id: number) => api.delete(`/announcements/${id}`),
}

// Stats
export const statsAPI = {
  overview: () => api.get('/stats/overview'),
  conference: (id: number) => api.get(`/stats/conference/${id}`),
  exportRegistrations: (params?: Record<string, string>) => api.get('/stats/export/registrations', { params, responseType: 'blob' }),
}

// Users
export const usersAPI = {
  list: (params?: Record<string, string>) => api.get('/users', { params }),
  getChairs: () => api.get('/users/chairs'),
  updateRole: (id: number, role: string) => api.put(`/users/${id}/role`, { role }),
  toggleActive: (id: number) => api.put(`/users/${id}/toggle-active`),
  edit: (id: number, data: Record<string, unknown>) => api.put(`/users/${id}`, data),
  resetPassword: (id: number, newPassword: string) => api.put(`/users/${id}/reset-password`, { new_password: newPassword }),
}

// Interviews
export const interviewsAPI = {
  list: (params?: Record<string, string>) => api.get('/interviews', { params }),
  assign: (data: Record<string, unknown>) => api.post('/interviews/assign', data),
  updateStatus: (id: number, status: string) => api.put(`/interviews/${id}/status`, { status }),
  delete: (id: number) => api.delete(`/interviews/${id}`),
}

// Homepage
export const homepageAPI = {
  getSections: () => api.get('/homepage/sections'),
  getAdminSections: () => api.get('/homepage/admin/sections'),
  updateSection: (id: number, data: Record<string, unknown>) => api.put(`/homepage/sections/${id}`, data),
  createSection: (data: Record<string, unknown>) => api.post('/homepage/sections', data),
  deleteSection: (id: number) => api.delete(`/homepage/sections/${id}`),
  reorderSections: (orders: { id: number; sort_order: number }[]) => api.put('/homepage/admin/reorder', { orders }),
}
