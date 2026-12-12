import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { donationApi, getErrorMessage, getFieldErrors } from '../api/client';
import { useAuth } from '../context/auth';
import Field from '../components/Field';
import Notice from '../components/Notice';
import { toLocalInputValue } from '../utils/format';

const HOUR = 60 * 60 * 1000;

function initialForm(city) {
  const start = new Date();
  start.setSeconds(0, 0);
  return {
    title: '',
    description: '',
    foodType: 'veg',
    servings: '',
    pickupAddress: '',
    city: city || '',
    pickupStart: toLocalInputValue(start),
    pickupEnd: toLocalInputValue(new Date(start.getTime() + 3 * HOUR)),
  };
}

function validate(form) {
  const errors = {};
  const start = new Date(form.pickupStart);
  const end = new Date(form.pickupEnd);
  const servings = Number(form.servings);

  if (form.title.trim().length < 3) errors.title = 'Give it a short title, at least 3 characters';
  if (!Number.isInteger(servings) || servings < 1 || servings > 5000) {
    errors.servings = 'Enter a whole number from 1 to 5000';
  }
  if (form.pickupAddress.trim().length < 5) errors.pickupAddress = 'Enter the full pickup address';
  if (!form.city.trim()) errors.city = 'City is required';
  if (Number.isNaN(start.getTime())) errors.pickupStart = 'Pick a start time';
  if (Number.isNaN(end.getTime())) errors.pickupEnd = 'Pick an end time';
  else if (end <= start) errors.pickupEnd = 'End must be after start';
  else if (end <= new Date()) errors.pickupEnd = 'End must be in the future';
  else if (end - start > 24 * HOUR) errors.pickupEnd = 'Keep the window to 24 hours or less';
  return errors;
}

export default function NewDonation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => initialForm(user?.city));
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setFieldErrors({ ...fieldErrors, [e.target.name]: undefined });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const errors = validate(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await donationApi.create({
        ...form,
        servings: Number(form.servings),
        // datetime-local has no timezone; converting here sends the moment the user meant.
        pickupStart: new Date(form.pickupStart).toISOString(),
        pickupEnd: new Date(form.pickupEnd).toISOString(),
      });
      navigate('/donor', { state: { message: 'Posted. NGOs near you can see it now.' } });
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  const field = (name) => ({ name, value: form[name], onChange: handleChange, error: fieldErrors[name] });

  return (
    <div className="container page narrow">
      <Link to="/donor" className="back-link">← Back to my donations</Link>
      <h1>Post surplus food</h1>
      <p className="muted">NGOs in your city will see this until someone claims it or the pickup window ends.</p>

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        <Notice>{error}</Notice>

        <Field label="What is it?" placeholder="e.g. Paneer butter masala, rice and rotis" maxLength={80} {...field('title')} />
        <Field
          as="textarea"
          label="Details (optional)"
          rows={3}
          maxLength={500}
          placeholder="How it's packed, anything the NGO should bring, allergens"
          {...field('description')}
        />

        <div className="field-row">
          <Field as="select" label="Food type" {...field('foodType')}>
            <select id="foodType" name="foodType" value={form.foodType} onChange={handleChange}>
              <option value="veg">Veg</option>
              <option value="non-veg">Non-veg</option>
              <option value="mixed">Veg and non-veg</option>
            </select>
          </Field>
          <Field label="Feeds about (people)" type="number" min={1} max={5000} inputMode="numeric" {...field('servings')} />
        </div>

        <Field label="Pickup address" placeholder="Building, street, landmark" maxLength={200} {...field('pickupAddress')} />
        <Field label="City" {...field('city')} />

        <div className="field-row">
          <Field label="Pickup from" type="datetime-local" {...field('pickupStart')} />
          <Field label="Pickup until" type="datetime-local" hint="The post closes on its own after this" {...field('pickupEnd')} />
        </div>

        <div className="form-actions">
          <Link to="/donor" className="btn btn-ghost">Cancel</Link>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Posting...' : 'Post donation'}
          </button>
        </div>
      </form>
    </div>
  );
}
