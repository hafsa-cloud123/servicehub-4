import { useState } from 'react';
import useAuth from '../hooks/useAuth.js';
import { getErrorMessage, getFieldErrors, updateProfile } from '../services/api.js';
import { capitalize } from '../utils/format.js';
import Alert from '../components/Alert.jsx';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [values, setValues] = useState({ name: user.name, phone: user.phone || '', city: user.city || '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const change = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
    setMessage(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (values.name.trim().length < 2) {
      setErrors({ name: 'Name must be at least 2 characters' });
      return;
    }
    setSaving(true);
    try {
      const res = await updateProfile({ name: values.name.trim(), phone: values.phone.trim(), city: values.city.trim() });
      updateUser(res.data);
      setMessage({ type: 'success', text: 'Profile updated' });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>My profile</h1>
      </div>
      {message && <Alert type={message.type} onClose={() => setMessage(null)}>{message.text}</Alert>}

      <form className="form" onSubmit={submit} noValidate>
        <div className="form-row">
          <div className="field">
            <label htmlFor="p-email">Email</label>
            <input id="p-email" value={user.email} disabled />
          </div>
          <div className="field">
            <label htmlFor="p-role">Account type</label>
            <input id="p-role" value={capitalize(user.role)} disabled />
          </div>
        </div>
        <div className="field">
          <label htmlFor="p-name">Full name</label>
          <input id="p-name" name="name" value={values.name} onChange={change} aria-invalid={!!errors.name} />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="p-phone">Phone</label>
            <input id="p-phone" name="phone" value={values.phone} onChange={change} />
          </div>
          <div className="field">
            <label htmlFor="p-city">City</label>
            <input id="p-city" name="city" value={values.city} onChange={change} />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </>
  );
}
