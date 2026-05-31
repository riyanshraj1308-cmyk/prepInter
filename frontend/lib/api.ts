import axios from 'axios'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: false,
})

// Attach JWT from localStorage
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('pp_token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    const guestId = localStorage.getItem('pp_guest_id')
    if (guestId) config.headers['X-Guest-Session'] = guestId
  }
  return config
})

export default api

// Auth
export const register = (data: { name: string; email: string; password: string }) =>
  api.post('/api/auth/register', data).then(r => r.data)

export const login = (data: { email: string; password: string }) =>
  api.post('/api/auth/login', data).then(r => r.data)

// Interviews
export const startInterview = (data: {
  job_description: string
  difficulty: string
  num_questions: number
  guest_session_id?: string
}) => api.post('/api/interviews/start', data).then(r => r.data)

export const submitAnswer = (interviewId: string, data: {
  question_id: string
  answer: string
  time_taken_seconds: number
}) => api.post(`/api/interviews/${interviewId}/answers`, data).then(r => r.data)

export const getHint = (interviewId: string, data: {
  question_id: string
  answer_so_far?: string
}) => api.post(`/api/interviews/${interviewId}/hint`, data).then(r => r.data)

export const getInterview = (id: string) =>
  api.get(`/api/interviews/${id}`).then(r => r.data)

// Sessions
export const createGuestSession = () =>
  api.post('/api/sessions/guest').then(r => r.data)

export const getMyStats = () =>
  api.get('/api/sessions/me/stats').then(r => r.data)

export const getMyInterviews = (skip = 0, limit = 10) =>
  api.get(`/api/sessions/me/interviews?skip=${skip}&limit=${limit}`).then(r => r.data)
