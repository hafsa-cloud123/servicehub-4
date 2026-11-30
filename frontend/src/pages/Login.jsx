import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { getErrorMessage, getFieldErrors } from '../services/api.js';
import { homeFor } from '../utils/format.js';
import Alert from '../components/Alert.jsx';

// The demo buttons are shown while developing, and in production only if VITE_SHOW_DEMO_ACCOUNTS=true.
// A public website should not show account passwords, so they are hidden by default.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true';

const DEMO = [
  { label: 'Customer', email: 'customer@servicehub.test' },
  { label: 'Provider', email: 'provider@servicehub.test' },
  { label: 'Admin', email: 'admin@servicehub.test' },
];

export default function Login() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ email: '', password: '' });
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
    const found = {};
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = 'Please enter a valid email address';
    if (!values.password) found.password = 'Password is required';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const user = await login(values.email.trim(), values.password);
      navigate(location.state?.from || homeFor(user.role), { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
      setErrors(getFieldErrors(err));
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>Log in</h1>
        {location.state?.message && <Alert type="info">{location.state.message}</Alert>}
        {sessionExpired && <Alert type="info">Your session has expired. Please log in again.</Alert>}
        {formError && <Alert type="error">{formError}</Alert>}

        <form className="form-plain" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={change} aria-invalid={!!errors.email} />
            {errors.email && <p className="field-error">{errors.email}</p>}
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" value={values.password} onChange={change} aria-invalid={!!errors.password} />
            {errors.password && <p className="field-error">{errors.password}</p>}
          </div>
          <button type="submit" className="btn btn-primary btn-large" disabled={submitting}>{submitting ? 'Logging in…' : 'Log in'}</button>
        </form>

        <p className="muted">
          No account yet? <Link to="/register">Create one</Link>
        </p>

        {SHOW_DEMO && (
          <div className="demo-box">
            <p><strong>Demo accounts</strong> (created by <code>npm run seed</code>, password <code>Password123</code>)</p>
            <div className="demo-buttons">
              {DEMO.map((d) => (
                <button key={d.label} type="button" className="btn btn-small" onClick={() => setValues({ email: d.email, password: 'Password123' })}>
                  Fill {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
