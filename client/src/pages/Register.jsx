import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { homePathFor, useAuth } from '../context/auth';
import { getErrorMessage, getFieldErrors } from '../api/client';
import Field from '../components/Field';
import Notice from '../components/Notice';

const EMPTY = {
  name: '',
  email: '',
  password: '',
  organization: '',
  phone: '',
  city: '',
};

// Quick checks so obvious mistakes show up before a round trip.
// The server runs the full validation again either way.
function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Enter a valid email address';
  if (form.password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/\d/.test(form.password)) errors.password = 'Password must contain at least one number';
  if (!form.organization.trim()) errors.organization = 'Organisation name is required';
  if (!/^[6-9]\d{9}$/.test(form.phone.trim())) errors.phone = 'Enter a valid 10-digit mobile number';
  if (!form.city.trim()) errors.city = 'City is required';
  return errors;
}

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'ngo' ? 'ngo' : 'donor');
  const [form, setForm] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={homePathFor(user)} replace />;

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
      const created = await register({ ...form, role });
      navigate(homePathFor(created), { replace: true });
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  const field = (name) => ({ name, value: form[name], onChange: handleChange, error: fieldErrors[name] });

  return (
    <div className="container auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>Create an account</h1>

        <fieldset className="role-picker">
          <legend>I am signing up as</legend>
          <label className={role === 'donor' ? 'active' : ''}>
            <input type="radio" name="role" value="donor" checked={role === 'donor'} onChange={() => setRole('donor')} />
            <strong>Food donor</strong>
            <span>Restaurant, mess, caterer, hotel</span>
          </label>
          <label className={role === 'ngo' ? 'active' : ''}>
            <input type="radio" name="role" value="ngo" checked={role === 'ngo'} onChange={() => setRole('ngo')} />
            <strong>NGO</strong>
            <span>We pick up and distribute food</span>
          </label>
        </fieldset>

        <Notice>{error}</Notice>

        <Field label="Your name" autoComplete="name" {...field('name')} />
        <Field
          label={role === 'donor' ? 'Business name' : 'NGO name'}
          autoComplete="organization"
          {...field('organization')}
        />
        <div className="field-row">
          <Field label="Mobile number" type="tel" inputMode="numeric" maxLength={10} {...field('phone')} />
          <Field label="City" autoComplete="address-level2" {...field('city')} />
        </div>
        <Field label="Email" type="email" autoComplete="email" {...field('email')} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, including a number"
          {...field('password')}
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
        <p className="auth-switch">
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
