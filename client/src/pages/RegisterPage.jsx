import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useForm } from '../hooks/useForm';
import { validateRegister } from '../utils/validation';
import FormField from '../components/ui/FormField';
import Alert from '../components/ui/Alert';

export default function RegisterPage() {
  const { register } = useAuth();
  const location = useLocation();

  const { values: form, errors, status, submitting, handleChange, handleSubmit } = useForm({
    initialValues: { name: '', email: '', password: '', confirmPassword: '' },
    validate: validateRegister,
    // confirmPassword stays in the browser. On success <GuestRoute> redirects (see App.jsx).
    onSubmit: async ({ name, email, password }) => {
      await register({ name, email, password });
    },
  });

  return (
    <section className="auth-page">
      <div className="card auth-card">
        <h1>Create your account</h1>
        <p className="text-muted">One account to rent items and list your own.</p>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <Alert type={status.type}>{status.message}</Alert>
          <FormField
            label="Full name"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            error={errors.name}
          />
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
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            hint="At least 8 characters, with a letter and a number"
          />
          <FormField
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
          />
          <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="auth-card__footer">
          Already have an account?{' '}
          <Link to="/login" state={location.state}>
            Log in
          </Link>
        </p>
      </div>
    </section>
  );
}
