import api from './axios';

export async function registerUser(payload) {
  const { data } = await api.post('/auth/register', payload);
  return data.data; // { user, token }
}

export async function loginUser(payload) {
  const { data } = await api.post('/auth/login', payload);
  return data.data; // { user, token }
}

export async function fetchMe() {
  const { data } = await api.get('/auth/me');
  return data.data.user;
}

export async function updateProfile(payload) {
  const { data } = await api.patch('/auth/me', payload);
  return data.data.user;
}

export async function changePassword(payload) {
  const { data } = await api.patch('/auth/me/password', payload);
  return data.data; // { user, token }
}
