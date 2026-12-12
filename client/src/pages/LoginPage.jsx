import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../api/axios';
import { validateLogin } from '../utils/validation';
import FormField from '../components/ui/FormField';
import Alert from '../components/ui/Alert';

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const clientErrors = validateLogin(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      // On success the user is set in AuthProvider and <GuestRoute> redirects
      // (back to the page that required login, if there was one).
      // This component unmounts, so only reset `submitting` on failure.
      await login(form);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="card auth-card">
        <h1>Welcome back</h1>
        <p className="text-muted">Log in to rent or lend items.</p>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <Alert>{serverError}</Alert>
          <FormField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            error={errors.email}
          />
          <FormField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
          />
          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="auth-card__footer">
          New here?{' '}
          {/* Pass the original destination along in case they sign up instead */}
          <Link to="/register" state={location.state}>
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}
