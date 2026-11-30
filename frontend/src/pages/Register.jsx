import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { getErrorMessage, getFieldErrors } from '../services/api.js';
import { homeFor } from '../utils/format.js';
import Alert from '../components/Alert.jsx';

const validate = (v) => {
  const e = {};
  if (v.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'Please enter a valid email address';
  if (v.password.length < 8) e.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(v.password)) e.password = 'Password must contain at least one letter';
  else if (!/\d/.test(v.password)) e.password = 'Password must contain at least one number';
  if (v.confirm !== v.password) e.confirm = 'Passwords do not match';
  return e;
};

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '', role: 'customer', phone: '', city: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const change = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        phone: values.phone.trim(),
        city: values.city.trim(),
      });
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
      setErrors((prev) => ({ ...prev, ...getFieldErrors(err) }));
      setSubmitting(false);
    }
  };

  const field = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} value={values[name]} onChange={change} aria-invalid={!!errors[name]} {...props} />
      {errors[name] && <p className="field-error">{errors[name]}</p>}
    </div>
  );

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>Create an account</h1>
        {formError && <Alert type="error">{formError}</Alert>}

        <form className="form-plain" onSubmit={submit} noValidate>
          <fieldset className="field">
            <legend>I want to</legend>
            <div className="role-picker">
              <label className={`role ${values.role === 'customer' ? 'on' : ''}`}>
                <input type="radio" name="role" value="customer" checked={values.role === 'customer'} onChange={change} />
                <strong>Book services</strong>
                <span>Customer account</span>
              </label>
              <label className={`role ${values.role === 'provider' ? 'on' : ''}`}>
                <input type="radio" name="role" value="provider" checked={values.role === 'provider'} onChange={change} />
                <strong>Offer services</strong>
                <span>Provider account</span>
              </label>
            </div>
          </fieldset>

          {field('name', 'Full name', { autoComplete: 'name' })}
          {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
          {field('password', 'Password', { type: 'password', autoComplete: 'new-password' })}
          <p className="muted small-print">At least 8 characters, with a letter and a number.</p>
          {field('confirm', 'Confirm password', { type: 'password', autoComplete: 'new-password' })}
          <div className="form-row">
            {field('phone', 'Phone (optional)', { autoComplete: 'tel' })}
            {field('city', 'City (optional)')}
          </div>
          <button type="submit" className="btn btn-primary btn-large" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'}</button>
        </form>

        <p className="muted">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}
