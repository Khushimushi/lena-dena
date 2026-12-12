import axios from 'axios';

// One configured axios instance for the whole app.
// In development VITE_API_URL is unset, so requests go to /api and Vite proxies them.
// In production set VITE_API_URL to the deployed backend, e.g. https://lena-dena-api.onrender.com/api
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Turns any axios error into a readable message for the UI.
// The backend always replies { success: false, message } on errors.
export function getErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (error.request) return 'Cannot reach the server. Is the API running?';
  return error.message || 'Something went wrong.';
}

export default api;
