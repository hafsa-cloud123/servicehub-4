import axios from 'axios';

// One shared Axios instance. Every request starts with this base URL (from .env).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  timeout: 30000, // free hosting can take a few seconds to wake up, so we wait up to 30 seconds
});

// ---------- authentication token ----------
// The token is kept in memory here and added to every request as:  Authorization: Bearer <token>
let authToken = null;
let onUnauthorized = null;

export const setAuthToken = (token) => {
  authToken = token;
};
// AuthContext registers a function here that logs the user out when the server says "401".
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

api.interceptors.request.use((config) => {
  if (authToken) config.headers.Authorization = `Bearer ${authToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // 401 while we had a token means the session expired or the token is no longer valid
    if (error.response?.status === 401 && authToken && onUnauthorized) onUnauthorized();
    return Promise.reject(error);
  }
);

// ---------- error helpers ----------
export const getErrorMessage = (err) => {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ECONNABORTED') return 'The server took too long to respond. If it was idle it may be waking up, so please try again in a few seconds.';
  if (err.request) return 'Cannot reach the server. Check that the backend is running.';
  return err.message || 'Something went wrong.';
};

// Turns the backend validation list [{field, message}] into { field: message } for forms.
export const getFieldErrors = (err) => {
  const list = err.response?.data?.errors;
  return Array.isArray(list) ? Object.fromEntries(list.map((e) => [e.field, e.message])) : {};
};

// Removes empty values so they are not sent as "?city=&search=".
const clean = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));
const get = (url, params) => api.get(url, { params: clean(params) }).then((r) => r.data);

// ---------- auth and profile ----------
export const login = (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data);
export const registerUser = (data) => api.post('/auth/register', data).then((r) => r.data);
export const getMe = () => get('/auth/me');
export const updateProfile = (data) => api.put('/users/me', data).then((r) => r.data);

// ---------- services ----------
export const getServices = (params) => get('/services', params);
export const getCities = () => get('/services/cities');
export const getMyServices = () => get('/services/my');
export const getService = (id) => get(`/services/${id}`);
export const getSlots = (id, date) => get(`/services/${id}/slots`, { date });
export const getServiceReviews = (id, params) => get(`/services/${id}/reviews`, params);
export const createService = (data) => api.post('/services', data).then((r) => r.data);
export const updateService = (id, data) => api.put(`/services/${id}`, data).then((r) => r.data);
export const deleteService = (id) => api.delete(`/services/${id}`).then((r) => r.data);

// ---------- categories ----------
export const getCategories = () => get('/categories');
export const createCategory = (data) => api.post('/categories', data).then((r) => r.data);
export const updateCategory = (id, data) => api.put(`/categories/${id}`, data).then((r) => r.data);
export const deleteCategory = (id) => api.delete(`/categories/${id}`).then((r) => r.data);

// ---------- bookings ----------
export const createBooking = (data) => api.post('/bookings', data).then((r) => r.data);
export const getMyBookings = (params) => get('/bookings/my', params);
export const getProviderBookings = (params) => get('/bookings/provider', params);
export const getAllBookings = (params) => get('/bookings', params);
export const updateBookingStatus = (id, status) => api.patch(`/bookings/${id}/status`, { status }).then((r) => r.data);
export const cancelBooking = (id) => api.patch(`/bookings/${id}/cancel`).then((r) => r.data);

// ---------- reviews ----------
export const createReview = (data) => api.post('/reviews', data).then((r) => r.data);
export const deleteReview = (id) => api.delete(`/reviews/${id}`).then((r) => r.data);

// ---------- admin ----------
export const getStats = () => get('/admin/stats');
export const getUsers = (params) => get('/users', params);
export const setUserActive = (id, isActive) => api.patch(`/users/${id}/status`, { isActive }).then((r) => r.data);

export default api;
