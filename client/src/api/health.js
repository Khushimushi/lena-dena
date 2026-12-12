import api from './axios';

// Each backend feature gets a small file of functions like this one,
// so components never build URLs themselves.
export async function fetchHealth() {
  const { data } = await api.get('/health');
  return data.data; // { status, database, uptimeSeconds }
}
