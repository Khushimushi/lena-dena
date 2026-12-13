import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createItem, fetchItem, updateItem } from '../api/items';
import { getErrorMessage } from '../api/axios';
import { useForm } from '../hooks/useForm';
import { useAuth } from '../hooks/useAuth';
import { useCategories } from '../hooks/useCategories';
import { CONDITION_LABELS } from '../utils/format';
import FormField from '../components/ui/FormField';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import ImageUploader from '../components/items/ImageUploader';

function validateItem(form) {
  const errors = {};
  if (form.title.trim().length < 3) errors.title = 'Title must be at least 3 characters';
  if (form.description.trim().length < 10) errors.description = 'Description must be at least 10 characters';
  if (!form.category) errors.category = 'Choose a category';
  const price = Number(form.pricePerDay);
  if (!Number.isInteger(price) || price < 1) errors.pricePerDay = 'Enter a whole number of at least 1';
  if (form.city.trim().length < 2) errors.city = 'City is required';
  return errors;
}

// One page for both "List an item" (/items/new) and "Edit" (/items/:id/edit).
export default function ItemFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { categories, conditions } = useCategories();

  const {
    values: form,
    setValues: setForm,
    errors,
    status,
    setStatus,
    submitting: saving,
    handleChange,
    handleSubmit,
  } = useForm({
    initialValues: {
      title: '',
      description: '',
      category: '',
      condition: 'good',
      pricePerDay: '',
      city: user.city || '',
      images: [],
    },
    validate: validateItem,
    onSubmit: async (values) => {
      const payload = { ...values, pricePerDay: Number(values.pricePerDay) };
      const saved = isEdit ? await updateItem(id, payload) : await createItem(payload);
      navigate(`/items/${saved._id}`);
    },
  });
  const [loading, setLoading] = useState(isEdit);

  // Edit mode: load the item and make sure it belongs to the current user.
  useEffect(() => {
    if (!isEdit) return;
    let ignore = false;
    fetchItem(id)
      .then((item) => {
        if (ignore) return;
        if (item.owner._id !== user._id) {
          navigate(`/items/${id}`, { replace: true });
          return;
        }
        setForm({
          title: item.title,
          description: item.description,
          category: item.category,
          condition: item.condition,
          pricePerDay: String(item.pricePerDay),
          city: item.city,
          images: item.images,
        });
      })
      .catch((err) => !ignore && setStatus({ type: 'error', message: getErrorMessage(err) }))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [id, isEdit, navigate, user._id, setForm, setStatus]);

  if (loading) return <Spinner label="Loading listing..." />;

  return (
    <section className="narrow">
      <h1>{isEdit ? 'Edit listing' : 'List an item for rent'}</h1>
      <p className="text-muted">Clear photos and an honest description get more bookings.</p>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <Alert type={status.type}>{status.message}</Alert>

        <ImageUploader
          value={form.images}
          onChange={(images) => setForm((prev) => ({ ...prev, images }))}
          error={errors.images}
        />

        <FormField
          label="Title"
          name="title"
          placeholder="e.g. Canon EOS 200D DSLR with kit lens"
          maxLength={100}
          value={form.title}
          onChange={handleChange}
          error={errors.title}
        />
        <FormField
          label="Description"
          name="description"
          as="textarea"
          rows={5}
          maxLength={2000}
          placeholder="What's included, condition details, pickup notes..."
          value={form.description}
          onChange={handleChange}
          error={errors.description}
        />

        <div className="form-row">
          <FormField label="Category" name="category" as="select" value={form.category} onChange={handleChange} error={errors.category}>
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </FormField>
          <FormField label="Condition" name="condition" as="select" value={form.condition} onChange={handleChange} error={errors.condition}>
            {conditions.map((c) => (
              <option key={c} value={c}>
                {CONDITION_LABELS[c] || c}
              </option>
            ))}
          </FormField>
        </div>

        <div className="form-row">
          <FormField
            label="Price per day (₹)"
            name="pricePerDay"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={form.pricePerDay}
            onChange={handleChange}
            error={errors.pricePerDay}
          />
          <FormField label="City" name="city" value={form.city} onChange={handleChange} error={errors.city} />
        </div>

        <div className="form-actions">
          <Link to={isEdit ? `/items/${id}` : '/'} className="btn btn--outline">
            Cancel
          </Link>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Publish listing'}
          </button>
        </div>
      </form>
    </section>
  );
}
