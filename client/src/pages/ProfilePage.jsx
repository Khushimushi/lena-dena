import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { updateProfile, changePassword } from '../api/auth';
import { getErrorMessage, getFieldErrors } from '../api/axios';
import { validatePassword } from '../utils/validation';
import FormField from '../components/ui/FormField';
import Alert from '../components/ui/Alert';

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user.name || '',
    phone: user.phone || '',
    city: user.city || '',
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || '',
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setStatus({ type: '', message: '' });
    try {
      const updated = await updateProfile(form);
      updateUser(updated);
      setStatus({ type: 'success', message: 'Profile saved.' });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setStatus({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h2>Profile details</h2>
      <Alert type={status.type}>{status.message}</Alert>
      <FormField label="Full name" name="name" value={form.name} onChange={handleChange} error={errors.name} />
      <div className="form-row">
        <FormField label="Phone" name="phone" value={form.phone} onChange={handleChange} error={errors.phone} />
        <FormField label="City" name="city" value={form.city} onChange={handleChange} error={errors.city} />
      </div>
      <FormField
        label="Avatar URL"
        name="avatarUrl"
        type="url"
        placeholder="https://..."
        value={form.avatarUrl}
        onChange={handleChange}
        error={errors.avatarUrl}
      />
      <FormField
        label="About you"
        name="bio"
        as="textarea"
        rows={3}
        maxLength={500}
        value={form.bio}
        onChange={handleChange}
        error={errors.bio}
      />
      <button type="submit" className="btn btn--primary" disabled={saving}>
        {saving ? 'Saving...' : 'Save profile'}
      </button>
    </form>
  );
}

function PasswordForm() {
  const { setSession } = useAuth();
  const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', message: '' });

    const clientErrors = {};
    if (!form.currentPassword) clientErrors.currentPassword = 'Current password is required';
    const pwError = validatePassword(form.newPassword);
    if (pwError) clientErrors.newPassword = pwError;
    if (form.newPassword !== form.confirmPassword) clientErrors.confirmPassword = 'Passwords do not match';
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSaving(true);
    try {
      const session = await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setSession(session); // the server issues a fresh token
      setForm(empty);
      setStatus({ type: 'success', message: 'Password updated.' });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setStatus({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h2>Change password</h2>
      <Alert type={status.type}>{status.message}</Alert>
      <FormField
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        value={form.currentPassword}
        onChange={handleChange}
        error={errors.currentPassword}
      />
      <FormField
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        value={form.newPassword}
        onChange={handleChange}
        error={errors.newPassword}
      />
      <FormField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        value={form.confirmPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
      />
      <button type="submit" className="btn btn--outline" disabled={saving}>
        {saving ? 'Updating...' : 'Update password'}
      </button>
    </form>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();
  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  return (
    <section>
      <div className="profile-header">
        <div className="avatar avatar--lg">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <h1>{user.name}</h1>
          <p className="text-muted">
            {user.email} · Member since {memberSince}
          </p>
        </div>
      </div>

      <div className="profile-grid">
        <ProfileForm />
        <PasswordForm />
      </div>
    </section>
  );
}
