// API test suite (Week 3): authentication, RBAC, booking rules, reviews, error handling.
//
// How to run (from the backend folder):
//   1. npm run seed        (fresh demo data)
//   2. npm run dev         (start the API in another terminal)
//   3. npm run test:api    (runs this file)
//
// It talks to the running API over HTTP, like Postman does, and reads the database directly
// only to check things the API hides (for example that passwords are stored as bcrypt hashes).
// It adds some test users and services to the database, so run `npm run seed` again afterwards
// if you want a clean database.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Service = require('../models/Service');

const BASE = process.env.API_URL || 'http://localhost:5000/api';
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + extra}`);
};
const call = async (method, path, { token, body, headers = {} } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json, headers: res.headers };
};
const show = (r) => JSON.stringify(r.json).slice(0, 220);

// ---- date helpers (the API uses Asia/Karachi as "today") ----
const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
const ymd = (offset) => new Date(new Date(`${todayStr}T00:00:00Z`).getTime() + offset * 86400000).toISOString().slice(0, 10);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wd = (s) => WD[new Date(`${s}T00:00:00Z`).getUTCDay()];
const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const uid = Math.random().toString(36).slice(2, 8);

const login = async (email, password = 'Password123') => (await call('POST', '/auth/login', { body: { email, password } })).json?.data?.token;
const register = async (name, role = 'customer') => {
  const email = `${name.toLowerCase().replace(/\s/g, '')}.${uid}@test.example`;
  const r = await call('POST', '/auth/register', { body: { name, email, password: 'Secret123', role } });
  return { email, token: r.json?.data?.token, user: r.json?.data?.user, res: r };
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  // ====================================================== AUTH
  console.log('\n--- Authentication ---');
  const adminToken = await login('admin@servicehub.test');
  const provToken = await login('provider@servicehub.test');
  const prov2Token = await login('provider2@servicehub.test');
  const custToken = await login('customer@servicehub.test');
  check('seed accounts can log in', adminToken && provToken && prov2Token && custToken);

  let r = await call('POST', '/auth/register', { body: { name: 'New Person', email: `new.${uid}@test.example`, password: 'Secret123' } });
  check('register -> 201 + token', r.status === 201 && !!r.json.data.token, show(r));
  check('register: role defaults to customer, no password in response', r.json.data.user.role === 'customer' && r.json.data.user.password === undefined && r.json.data.user.__v === undefined);
  const newEmail = `new.${uid}@test.example`;
  r = await call('POST', '/auth/register', { body: { name: 'New Person', email: newEmail, password: 'Secret123' } });
  check('register duplicate email -> 409', r.status === 409, show(r));
  r = await call('POST', '/auth/register', { body: { name: 'Evil', email: `evil.${uid}@test.example`, password: 'Secret123', role: 'admin' } });
  check('register with role=admin -> 400', r.status === 400 && r.json.errors.some((e) => e.field === 'role'), show(r));
  r = await call('POST', '/auth/register', { body: { name: 'Weak', email: `weak.${uid}@test.example`, password: 'abc' } });
  check('register weak password -> 400', r.status === 400 && r.json.errors.some((e) => e.field === 'password'));
  r = await call('POST', '/auth/register', { body: { name: 'Weak', email: `weak.${uid}@test.example`, password: 'abcdefgh' } });
  check('register password without a number -> 400', r.status === 400 && /number/.test(JSON.stringify(r.json.errors)));
  r = await call('POST', '/auth/register', { body: { name: 'W', email: 'not-an-email', password: 'Secret123' } });
  check('register bad name + email -> 400 with 2 field errors', r.status === 400 && r.json.errors.length >= 2, show(r));
  r = await call('POST', '/auth/register', { body: {} });
  check('register empty body -> 400', r.status === 400);

  const rowInDb = await User.findOne({ email: newEmail }).select('+password');
  check('password is stored as a bcrypt hash', /^\$2[aby]\$/.test(rowInDb.password) && rowInDb.password !== 'Secret123');

  r = await call('POST', '/auth/login', { body: { email: 'customer@servicehub.test', password: 'WrongPass1' } });
  const wrongPw = r;
  check('login wrong password -> 401', r.status === 401 && r.json.message === 'Invalid email or password');
  r = await call('POST', '/auth/login', { body: { email: 'nobody@servicehub.test', password: 'Password123' } });
  check('login unknown email -> same 401 message (no user enumeration)', r.status === 401 && r.json.message === wrongPw.json.message);
  r = await call('POST', '/auth/login', { body: { email: { $gt: '' }, password: { $gt: '' } } });
  check('login NoSQL injection attempt -> 400', r.status === 400, show(r));
  r = await call('POST', '/auth/login', { body: { email: 'customer@servicehub.test' } });
  check('login missing password -> 400', r.status === 400);
  r = await call('POST', '/auth/login', { body: { email: 'Customer@ServiceHub.test', password: 'Password123' } });
  check('login email is not case sensitive', r.status === 200);

  r = await call('GET', '/auth/me', { token: custToken });
  check('GET /auth/me with token -> 200', r.status === 200 && r.json.data.email === 'customer@servicehub.test' && r.json.data.role === 'customer');
  r = await call('GET', '/auth/me');
  check('GET /auth/me without token -> 401', r.status === 401);
  r = await call('GET', '/auth/me', { token: 'garbage.token.value' });
  check('garbage token -> 401 invalid', r.status === 401 && /Invalid token/.test(r.json.message));
  const custId = (await User.findOne({ email: 'customer@servicehub.test' }))._id.toString();
  const expired = jwt.sign({ id: custId, role: 'customer' }, process.env.JWT_SECRET, { expiresIn: -10 });
  r = await call('GET', '/auth/me', { token: expired });
  check('expired token -> 401 session expired', r.status === 401 && /expired/.test(r.json.message), show(r));
  const forged = jwt.sign({ id: custId, role: 'admin' }, 'some-other-secret-value-1234567890');
  r = await call('GET', '/auth/me', { token: forged });
  check('token signed with a wrong secret -> 401', r.status === 401);
  r = await call('GET', '/auth/me', { headers: { Authorization: custToken } });
  check('header without "Bearer " -> 401', r.status === 401);
  // role inside token is not trusted: a customer token edited to say "admin" cannot work (signature) and
  // a valid customer token never gets admin rights because the role is read from the database
  const lieToken = jwt.sign({ id: custId, role: 'admin' }, process.env.JWT_SECRET);
  r = await call('GET', '/admin/stats', { token: lieToken });
  check('role claim in token is ignored (role comes from database) -> 403', r.status === 403, show(r));

  // ====================================================== RBAC
  console.log('\n--- Authorization (RBAC) ---');
  const cats = (await call('GET', '/categories')).json.data;
  const catElec = cats.find((c) => c.name === 'Electrician')._id;
  r = await call('POST', '/categories', { body: { name: `Cat ${uid}` } });
  check('POST /categories without token -> 401', r.status === 401);
  r = await call('POST', '/categories', { token: custToken, body: { name: `Cat ${uid}` } });
  check('POST /categories as customer -> 403', r.status === 403 && /permission/.test(r.json.message));
  r = await call('POST', '/categories', { token: provToken, body: { name: `Cat ${uid}` } });
  check('POST /categories as provider -> 403', r.status === 403);
  r = await call('POST', '/categories', { token: adminToken, body: { name: `Cat ${uid}` } });
  check('POST /categories as admin -> 201', r.status === 201, show(r));
  const newCat = r.json.data?._id;
  r = await call('PUT', `/categories/${newCat}`, { token: custToken, body: { name: 'Hacked' } });
  check('PUT /categories as customer -> 403', r.status === 403);
  r = await call('DELETE', `/categories/${newCat}`, { token: provToken });
  check('DELETE /categories as provider -> 403', r.status === 403);
  r = await call('DELETE', `/categories/${newCat}`, { token: adminToken });
  check('DELETE /categories as admin -> 200', r.status === 200);
  r = await call('GET', '/categories');
  check('GET /categories stays public', r.status === 200);

  const svcBody = (over = {}) => ({ title: `Test Service ${uid}`, description: 'A service created by the automated API test.', category: catElec, price: 1000, durationMinutes: 60, city: 'Lahore', workingDays: ALL_DAYS, startTime: '09:00', endTime: '12:00', ...over });
  r = await call('POST', '/services', { body: svcBody() });
  check('POST /services without token -> 401', r.status === 401);
  r = await call('POST', '/services', { token: custToken, body: svcBody() });
  check('POST /services as customer -> 403', r.status === 403);
  r = await call('POST', '/services', { token: adminToken, body: svcBody() });
  check('POST /services as admin -> 403 (providers only)', r.status === 403);
  const provId = (await User.findOne({ email: 'provider@servicehub.test' }))._id.toString();
  r = await call('POST', '/services', { token: provToken, body: { ...svcBody(), provider: '64b7f0f0f0f0f0f0f0f0f0f0' } });
  check('POST /services as provider -> 201, owner = token user (body provider ignored)', r.status === 201 && r.json.data.provider._id === provId, show(r));
  const S1 = r.json.data._id;

  r = await call('PUT', `/services/${S1}`, { token: prov2Token, body: svcBody({ title: 'Stolen' }) });
  check('PUT service of another provider -> 403', r.status === 403 && /own services/.test(r.json.message));
  r = await call('PUT', `/services/${S1}`, { token: custToken, body: svcBody() });
  check('PUT service as customer -> 403', r.status === 403);
  r = await call('PUT', `/services/${S1}`, { token: provToken, body: svcBody({ title: `Test Service ${uid} v2` }) });
  check('PUT own service -> 200', r.status === 200 && r.json.data.title.endsWith('v2'));
  r = await call('DELETE', `/services/${S1}`, { token: prov2Token });
  check('DELETE service of another provider -> 403', r.status === 403);
  r = await call('DELETE', `/services/${S1}`, { token: custToken });
  check('DELETE service as customer -> 403', r.status === 403);

  r = await call('GET', '/services/my', { token: provToken });
  check('GET /services/my as provider -> only own services', r.status === 200 && r.json.data.length > 0 && r.json.data.every((s) => s.provider._id === provId), show(r));
  r = await call('GET', '/services/my', { token: custToken });
  check('GET /services/my as customer -> 403', r.status === 403);
  r = await call('GET', '/services/my');
  check('GET /services/my without token -> 401', r.status === 401);

  r = await call('GET', '/bookings', { token: custToken });
  check('GET /bookings (all) as customer -> 403', r.status === 403);
  r = await call('GET', '/bookings', { token: provToken });
  check('GET /bookings (all) as provider -> 403', r.status === 403);
  r = await call('GET', '/bookings');
  check('GET /bookings without token -> 401', r.status === 401);
  r = await call('GET', '/bookings', { token: adminToken });
  check('GET /bookings as admin -> 200', r.status === 200 && Array.isArray(r.json.data) && r.json.pagination.total >= 5);
  r = await call('GET', '/bookings/my', { token: provToken });
  check('GET /bookings/my as provider -> 403', r.status === 403);
  r = await call('GET', '/bookings/provider', { token: custToken });
  check('GET /bookings/provider as customer -> 403', r.status === 403);
  r = await call('GET', '/admin/stats', { token: custToken });
  check('GET /admin/stats as customer -> 403', r.status === 403);
  r = await call('GET', '/users', { token: provToken });
  check('GET /users as provider -> 403', r.status === 403);
  r = await call('GET', '/users', { token: adminToken });
  check('GET /users as admin -> 200 and no passwords', r.status === 200 && r.json.data.length >= 4 && r.json.data.every((u) => u.password === undefined));
  r = await call('GET', '/users?role=provider', { token: adminToken });
  check('GET /users?role=provider filter', r.json.data.length >= 2 && r.json.data.every((u) => u.role === 'provider'));
  r = await call('GET', '/users?search=demo%20cust', { token: adminToken });
  check('GET /users?search=', r.json.data.length === 1 && r.json.data[0].email === 'customer@servicehub.test', show(r));
  r = await call('GET', '/users?role=boss', { token: adminToken });
  check('GET /users?role=invalid -> 400', r.status === 400);

  r = await call('PUT', '/users/me', { token: custToken, body: { name: 'Demo Customer', city: 'Lahore', role: 'admin', email: 'hacker@x.com', isActive: false } });
  const meNow = await User.findOne({ email: 'customer@servicehub.test' });
  check('PUT /users/me ignores role/email/isActive', r.status === 200 && meNow.role === 'customer' && meNow.isActive === true);
  r = await call('PUT', '/users/me', { token: custToken, body: { name: 'X' } });
  check('PUT /users/me invalid name -> 400', r.status === 400);
  r = await call('PUT', '/users/me', { body: { name: 'Anon' } });
  check('PUT /users/me without token -> 401', r.status === 401);

  // ---- user status
  const victim = await register('Status Victim');
  r = await call('PATCH', `/users/${victim.user._id}/status`, { token: adminToken, body: { isActive: false } });
  check('admin deactivates a user -> 200', r.status === 200 && r.json.data.isActive === false);
  r = await call('GET', '/auth/me', { token: victim.token });
  check('deactivated user: existing token stops working -> 403', r.status === 403 && /deactivated/.test(r.json.message), show(r));
  r = await call('POST', '/auth/login', { body: { email: victim.email, password: 'Secret123' } });
  check('deactivated user cannot log in -> 403', r.status === 403);
  r = await call('PATCH', `/users/${victim.user._id}/status`, { token: adminToken, body: { isActive: true } });
  r = await call('GET', '/auth/me', { token: victim.token });
  check('reactivated user works again', r.status === 200);
  const adminId = (await User.findOne({ email: 'admin@servicehub.test' }))._id;
  r = await call('PATCH', `/users/${adminId}/status`, { token: adminToken, body: { isActive: false } });
  check('admin cannot deactivate self -> 400', r.status === 400);
  r = await call('PATCH', `/users/${victim.user._id}/status`, { token: adminToken, body: { isActive: 'no' } });
  check('status body must be boolean -> 400', r.status === 400);
  r = await call('PATCH', '/users/123/status', { token: adminToken, body: { isActive: true } });
  check('status with invalid id -> 400', r.status === 400);
  r = await call('PATCH', '/users/64b7f0f0f0f0f0f0f0f0f0f0/status', { token: adminToken, body: { isActive: true } });
  check('status with unknown id -> 404', r.status === 404);
  r = await call('PATCH', `/users/${victim.user._id}/status`, { token: custToken, body: { isActive: false } });
  check('customer cannot change user status -> 403', r.status === 403);
  const deleted = await register('Ghost User');
  await User.deleteOne({ _id: deleted.user._id });
  r = await call('GET', '/auth/me', { token: deleted.token });
  check('token of a deleted account -> 401', r.status === 401);

  // ====================================================== SLOTS
  console.log('\n--- Slots ---');
  const D3 = ymd(20), D4 = ymd(21), D5 = ymd(22);
  r = await call('GET', `/services/${S1}/slots?date=${D3}`);
  check('slots: 3 available slots (public)', r.status === 200 && r.json.data.slots.length === 3 && r.json.data.slots.every((s) => s.available), show(r));
  check('slots: slot names', r.json.data.slots.map((s) => s.timeSlot).join() === '09:00-10:00,10:00-11:00,11:00-12:00');
  r = await call('GET', `/services/${S1}/slots?date=${ymd(-1)}`);
  check('slots: past date -> 400', r.status === 400);
  r = await call('GET', `/services/${S1}/slots?date=2026-02-30`);
  check('slots: impossible date -> 400', r.status === 400);
  r = await call('GET', `/services/${S1}/slots`);
  check('slots: missing date -> 400', r.status === 400);
  r = await call('GET', `/services/64b7f0f0f0f0f0f0f0f0f0f0/slots?date=${D3}`);
  check('slots: unknown service -> 404', r.status === 404);
  r = await call('GET', `/services/abc/slots?date=${D3}`);
  check('slots: invalid service id -> 400', r.status === 400);

  // service that only works on one weekday
  const monDate = [20, 21, 22, 23, 24, 25, 26, 27].map(ymd).find((d) => wd(d) === 'Mon');
  const tueDate = [20, 21, 22, 23, 24, 25, 26, 27].map(ymd).find((d) => wd(d) === 'Tue');
  r = await call('POST', '/services', { token: provToken, body: svcBody({ title: `Monday Only ${uid}`, workingDays: ['Mon'] }) });
  const S_MON = r.json.data._id;
  r = await call('GET', `/services/${S_MON}/slots?date=${tueDate}`);
  check('slots: non-working weekday -> empty list', r.status === 200 && r.json.data.slots.length === 0 && /not available/.test(r.json.message), show(r));
  r = await call('GET', `/services/${S_MON}/slots?date=${monDate}`);
  check('slots: working weekday has slots', r.json.data.slots.length === 3);

  // ====================================================== BOOKINGS
  console.log('\n--- Booking logic ---');
  const custA = await register('Customer A');
  const custB = await register('Customer B');
  const custC = await register('Customer C');

  r = await call('POST', '/bookings', { body: { service: S1, date: D3, timeSlot: '09:00-10:00' } });
  check('POST /bookings without token -> 401', r.status === 401);
  r = await call('POST', '/bookings', { token: provToken, body: { service: S1, date: D3, timeSlot: '09:00-10:00' } });
  check('POST /bookings as provider -> 403', r.status === 403);
  r = await call('POST', '/bookings', { token: adminToken, body: { service: S1, date: D3, timeSlot: '09:00-10:00' } });
  check('POST /bookings as admin -> 403', r.status === 403);

  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D3, timeSlot: '09:00-10:00', notes: 'Gate code 1234' } });
  check('customer books a slot -> 201 pending', r.status === 201 && r.json.data.status === 'pending' && r.json.data.price === 1000, show(r));
  const B1 = r.json.data._id;
  check('booking links customer, provider and service', r.json.data.customer.name === 'Customer A' && r.json.data.provider._id === provId && r.json.data.service.title.includes('Test Service'));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D3, timeSlot: '09:00-10:00' } });
  check('same customer books same slot again -> 409', r.status === 409, show(r));
  r = await call('POST', '/bookings', { token: custB.token, body: { service: S1, date: D3, timeSlot: '09:00-10:00' } });
  check('another customer books the taken slot -> 409', r.status === 409 && /no longer available/.test(r.json.message), show(r));
  r = await call('GET', `/services/${S1}/slots?date=${D3}`);
  check('slots endpoint shows the slot as booked', r.json.data.slots[0].available === false && r.json.data.slots[0].reason === 'booked' && r.json.data.slots[1].available);

  // price snapshot
  await call('PUT', `/services/${S1}`, { token: provToken, body: svcBody({ title: `Test Service ${uid} v2`, price: 2500 }) });
  r = await call('GET', `/bookings/${B1}`, { token: custA.token });
  check('price snapshot: old booking keeps the old price', r.json.data.price === 1000, show(r));

  // concurrency: two customers click at the same moment
  const [c1, c2] = await Promise.all([
    call('POST', '/bookings', { token: custB.token, body: { service: S1, date: D3, timeSlot: '10:00-11:00' } }),
    call('POST', '/bookings', { token: custC.token, body: { service: S1, date: D3, timeSlot: '10:00-11:00' } }),
  ]);
  const codes = [c1.status, c2.status].sort();
  check('race: two simultaneous bookings -> exactly one 201 and one 409', codes[0] === 201 && codes[1] === 409, codes.join());
  const bookingsInSlot = await Booking.countDocuments({ provider: provId, date: new Date(`${D3}T00:00:00.000Z`), timeSlot: '10:00-11:00', status: { $in: ['pending', 'confirmed'] } });
  check('race: database holds only one active booking for the slot', bookingsInSlot === 1);
  const winnerRes = c1.status === 201 ? c1 : c2;
  const winnerTok = c1.status === 201 ? custB.token : custC.token;
  const B2 = winnerRes.json.data._id;

  // validation of booking input
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: ymd(-1), timeSlot: '09:00-10:00' } });
  check('booking a past date -> 400', r.status === 400 && /past/.test(r.json.message), show(r));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S_MON, date: tueDate, timeSlot: '09:00-10:00' } });
  check('booking on a non-working weekday -> 400', r.status === 400 && /not available on Tue/.test(r.json.message), show(r));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D4, timeSlot: '13:00-14:00' } });
  check('booking outside working hours -> 400', r.status === 400 && /Invalid time slot/.test(r.json.message), show(r));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D4, timeSlot: '09:30-10:30' } });
  check('booking a misaligned slot -> 400', r.status === 400 && /Invalid time slot/.test(r.json.message));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D4, timeSlot: 'abc' } });
  check('booking with malformed slot -> 400 validation', r.status === 400 && r.json.errors.some((e) => e.field === 'timeSlot'));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: '05-12-2026', timeSlot: '09:00-10:00' } });
  check('booking with wrong date format -> 400', r.status === 400 && r.json.errors.some((e) => e.field === 'date'));
  r = await call('POST', '/bookings', { token: custA.token, body: {} });
  check('booking with empty body -> 400', r.status === 400 && r.json.errors.length >= 3);
  r = await call('POST', '/bookings', { token: custA.token, body: { service: 'abc', date: D4, timeSlot: '09:00-10:00' } });
  check('booking with invalid service id -> 400', r.status === 400);
  r = await call('POST', '/bookings', { token: custA.token, body: { service: '64b7f0f0f0f0f0f0f0f0f0f0', date: D4, timeSlot: '09:00-10:00' } });
  check('booking an unknown service -> 404', r.status === 404);

  // today: slots that already started cannot be booked
  r = await call('POST', '/services', { token: provToken, body: svcBody({ title: `All Day ${uid}`, startTime: '00:00', endTime: '23:00' }) });
  const S_DAY = r.json.data._id;
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S_DAY, date: todayStr, timeSlot: '00:00-01:00' } });
  check('booking a slot that already started today -> 400', r.status === 400 && /already started/.test(r.json.message), show(r));
  r = await call('GET', `/services/${S_DAY}/slots?date=${todayStr}`);
  check('slots today: first slot is marked "past"', r.json.data.slots[0].available === false && r.json.data.slots[0].reason === 'past');

  // overlap between two services of the same provider
  r = await call('POST', '/services', { token: provToken, body: svcBody({ title: `Half Hour ${uid}`, durationMinutes: 30 }) });
  const S_HALF = r.json.data._id;
  r = await call('POST', '/bookings', { token: custC.token, body: { service: S_HALF, date: D3, timeSlot: '09:30-10:00' } });
  check('overlap with the same provider’s other service -> 409', r.status === 409, show(r));
  r = await call('GET', `/services/${S_HALF}/slots?date=${D3}`);
  const s0900 = r.json.data.slots.filter((s) => s.timeSlot === '09:00-09:30' || s.timeSlot === '09:30-10:00');
  check('slots of the other service also show the overlap as booked', s0900.every((s) => !s.available), show(r));

  // customer cannot be in two places
  r = await call('POST', '/services', { token: prov2Token, body: svcBody({ title: `Other Provider ${uid}` }) });
  const S_P2 = r.json.data._id;
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S_P2, date: D3, timeSlot: '09:00-10:00' } });
  check('customer double-booking themselves -> 409', r.status === 409 && /already have a booking/.test(r.json.message), show(r));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S_P2, date: D3, timeSlot: '11:00-12:00' } });
  check('customer books a different time with another provider -> 201', r.status === 201);
  const B_P2 = r.json.data._id;

  // lists
  r = await call('GET', '/bookings/my', { token: custA.token });
  check('GET /bookings/my lists only own bookings', r.status === 200 && r.json.data.length === 2 && r.json.data.every((b) => b.customer._id === custA.user._id), show(r));
  r = await call('GET', '/bookings/my?status=pending', { token: custA.token });
  check('GET /bookings/my?status=pending', r.json.data.length === 2);
  r = await call('GET', '/bookings/my?status=completed', { token: custA.token });
  check('GET /bookings/my?status=completed -> empty', r.json.data.length === 0);
  r = await call('GET', '/bookings/my?status=flying', { token: custA.token });
  check('GET /bookings/my?status=invalid -> 400', r.status === 400);
  r = await call('GET', '/bookings/provider?status=pending', { token: provToken });
  check('GET /bookings/provider lists requests for this provider only', r.status === 200 && r.json.data.every((b) => b.provider._id === provId) && r.json.data.length >= 3, show(r));
  check('provider sees customer contact details', r.json.data.some((b) => b.customer.email));

  // single booking permissions
  r = await call('GET', `/bookings/${B1}`, { token: custA.token });
  check('GET /bookings/:id as its customer -> 200', r.status === 200);
  r = await call('GET', `/bookings/${B1}`, { token: provToken });
  check('GET /bookings/:id as its provider -> 200', r.status === 200);
  r = await call('GET', `/bookings/${B1}`, { token: adminToken });
  check('GET /bookings/:id as admin -> 200', r.status === 200);
  r = await call('GET', `/bookings/${B1}`, { token: custB.token });
  check('GET /bookings/:id as another customer -> 403', r.status === 403);
  r = await call('GET', `/bookings/${B1}`, { token: prov2Token });
  check('GET /bookings/:id as another provider -> 403', r.status === 403);
  r = await call('GET', '/bookings/abc', { token: adminToken });
  check('GET /bookings/:id invalid id -> 400', r.status === 400);
  r = await call('GET', '/bookings/64b7f0f0f0f0f0f0f0f0f0f0', { token: adminToken });
  check('GET /bookings/:id unknown id -> 404', r.status === 404);

  // status workflow
  console.log('\n--- Booking status workflow ---');
  r = await call('PATCH', `/bookings/${B1}/status`, { token: prov2Token, body: { status: 'confirmed' } });
  check('another provider cannot confirm -> 403', r.status === 403);
  r = await call('PATCH', `/bookings/${B1}/status`, { token: custA.token, body: { status: 'confirmed' } });
  check('customer cannot confirm -> 403', r.status === 403);
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'completed' } });
  check('pending -> completed is not allowed -> 409', r.status === 409 && /cannot be changed/.test(r.json.message), show(r));
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'cancelled' } });
  check('provider cannot set "cancelled" -> 400', r.status === 400);
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: {} });
  check('status missing -> 400', r.status === 400);
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'confirmed' } });
  check('pending -> confirmed -> 200', r.status === 200 && r.json.data.status === 'confirmed');
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'confirmed' } });
  check('confirmed -> confirmed -> 409', r.status === 409);
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'rejected' } });
  check('confirmed -> rejected -> 409', r.status === 409);
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'completed' } });
  check('confirmed -> completed -> 200', r.status === 200 && r.json.data.status === 'completed');
  r = await call('PATCH', `/bookings/${B1}/status`, { token: provToken, body: { status: 'rejected' } });
  check('completed is final -> 409', r.status === 409);
  r = await call('PATCH', `/bookings/${B1}/cancel`, { token: custA.token });
  check('cancel a completed booking -> 409', r.status === 409);

  // reject frees the slot
  r = await call('PATCH', `/bookings/${B2}/status`, { token: provToken, body: { status: 'rejected' } });
  check('pending -> rejected -> 200', r.status === 200 && r.json.data.status === 'rejected');
  r = await call('PATCH', `/bookings/${B2}/cancel`, { token: winnerTok });
  check('cancel a rejected booking -> 409', r.status === 409);
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D3, timeSlot: '10:00-11:00' } });
  check('a rejected booking frees the slot for others -> 201', r.status === 201, show(r));
  const B3 = r.json.data._id;

  // cancel rules
  console.log('\n--- Cancellation ---');
  r = await call('PATCH', `/bookings/${B3}/cancel`, { token: custB.token });
  check('another customer cannot cancel -> 403', r.status === 403);
  r = await call('PATCH', `/bookings/${B3}/cancel`, { token: provToken });
  check('provider cannot use the customer cancel route -> 403', r.status === 403);
  r = await call('PATCH', `/bookings/${B3}/cancel`, { token: custA.token });
  check('customer cancels own pending booking -> 200', r.status === 200 && r.json.data.status === 'cancelled');
  r = await call('PATCH', `/bookings/${B3}/cancel`, { token: custA.token });
  check('cancel twice -> 409', r.status === 409);
  r = await call('POST', '/bookings', { token: custB.token, body: { service: S1, date: D3, timeSlot: '10:00-11:00' } });
  check('a cancelled booking frees the slot -> 201', r.status === 201);
  const B4 = r.json.data._id;
  r = await call('PATCH', `/bookings/${B4}/status`, { token: provToken, body: { status: 'confirmed' } });
  r = await call('PATCH', `/bookings/${B4}/cancel`, { token: custB.token });
  check('customer cancels a confirmed booking -> 200', r.status === 200);
  // a booking that already started cannot be cancelled (insert one directly in the database)
  const startedBooking = await Booking.create({ customer: custC.user._id, provider: provId, service: S_DAY, date: new Date(`${todayStr}T00:00:00.000Z`), timeSlot: '00:00-01:00', price: 1000, status: 'confirmed' });
  r = await call('PATCH', `/bookings/${startedBooking._id}/cancel`, { token: custC.token });
  check('cancel a booking that already started -> 409', r.status === 409 && /already started/.test(r.json.message), show(r));
  await Booking.deleteOne({ _id: startedBooking._id });
  r = await call('PATCH', '/bookings/abc/cancel', { token: custA.token });
  check('cancel with invalid id -> 400', r.status === 400);
  r = await call('PATCH', '/bookings/64b7f0f0f0f0f0f0f0f0f0f0/cancel', { token: custA.token });
  check('cancel unknown booking -> 404', r.status === 404);

  // ====================================================== REVIEWS
  console.log('\n--- Reviews ---');
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B_P2, rating: 5 } });
  check('review a pending booking -> 409', r.status === 409 && /completed/.test(r.json.message), show(r));
  r = await call('POST', '/reviews', { token: custB.token, body: { booking: B1, rating: 5 } });
  check('review someone else’s booking -> 403', r.status === 403);
  r = await call('POST', '/reviews', { token: provToken, body: { booking: B1, rating: 5 } });
  check('provider cannot review -> 403', r.status === 403);
  r = await call('POST', '/reviews', { body: { booking: B1, rating: 5 } });
  check('review without token -> 401', r.status === 401);
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B1, rating: 6 } });
  check('rating 6 -> 400', r.status === 400 && r.json.errors.some((e) => e.field === 'rating'));
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B1, rating: 0 } });
  check('rating 0 -> 400', r.status === 400);
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B1, rating: 4.5 } });
  check('rating 4.5 -> 400 (whole numbers only)', r.status === 400);
  r = await call('POST', '/reviews', { token: custA.token, body: { rating: 5 } });
  check('review without booking -> 400', r.status === 400);
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: '64b7f0f0f0f0f0f0f0f0f0f0', rating: 5 } });
  check('review of unknown booking -> 404', r.status === 404);
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B1, rating: 5, comment: 'x'.repeat(501) } });
  check('review comment longer than 500 -> 400', r.status === 400);
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B1, rating: 5, comment: 'Excellent work' } });
  check('review of a completed booking -> 201', r.status === 201 && r.json.data.rating === 5 && r.json.data.customer.name === 'Customer A' && r.json.data.customer.email === undefined, show(r));
  const REV1 = r.json.data._id;
  r = await call('POST', '/reviews', { token: custA.token, body: { booking: B1, rating: 3 } });
  check('second review of the same booking -> 409', r.status === 409);
  r = await call('GET', `/services/${S1}`);
  check('service rating updated (5.0, 1 review)', r.json.data.averageRating === 5 && r.json.data.reviewCount === 1, show(r));

  // second completed booking with a lower rating
  r = await call('POST', '/bookings', { token: custC.token, body: { service: S1, date: D4, timeSlot: '09:00-10:00' } });
  const B5 = r.json.data._id;
  await call('PATCH', `/bookings/${B5}/status`, { token: provToken, body: { status: 'confirmed' } });
  await call('PATCH', `/bookings/${B5}/status`, { token: provToken, body: { status: 'completed' } });
  r = await call('POST', '/reviews', { token: custC.token, body: { booking: B5, rating: 2, comment: 'Late arrival' } });
  const REV2 = r.json.data._id;
  r = await call('GET', `/services/${S1}`);
  check('average of 5 and 2 = 3.5 with 2 reviews', r.json.data.averageRating === 3.5 && r.json.data.reviewCount === 2, show(r));
  r = await call('GET', `/bookings/my?status=completed`, { token: custA.token });
  check('completed booking list shows reviewed = true', r.json.data.length === 1 && r.json.data[0].reviewed === true);
  r = await call('GET', `/services/${S1}/reviews`);
  check('GET /services/:id/reviews is public, newest first, no emails', r.status === 200 && r.json.data.length === 2 && r.json.data[0].comment === 'Late arrival' && r.json.data.every((x) => x.customer.email === undefined), show(r));
  r = await call('DELETE', `/reviews/${REV2}`, { token: custC.token });
  check('customer cannot delete a review -> 403', r.status === 403);
  r = await call('DELETE', `/reviews/${REV2}`, { token: adminToken });
  check('admin deletes a review -> 200', r.status === 200);
  r = await call('GET', `/services/${S1}`);
  check('rating recalculated after delete (5.0, 1 review)', r.json.data.averageRating === 5 && r.json.data.reviewCount === 1, show(r));
  r = await call('DELETE', `/reviews/${REV2}`, { token: adminToken });
  check('delete review again -> 404', r.status === 404);
  r = await call('DELETE', '/reviews/abc', { token: adminToken });
  check('delete review invalid id -> 400', r.status === 400);

  // ====================================================== DELETE SERVICE RULES
  console.log('\n--- Deleting services with bookings ---');
  r = await call('POST', '/bookings', { token: custB.token, body: { service: S1, date: D5, timeSlot: '09:00-10:00' } });
  const B6 = r.json.data._id;
  r = await call('DELETE', `/services/${S1}`, { token: provToken });
  check('delete a service with a pending booking -> 409', r.status === 409 && /pending or confirmed/.test(r.json.message), show(r));
  await call('PATCH', `/bookings/${B6}/cancel`, { token: custB.token });
  // B4 was cancelled, B3 cancelled, B1 and B5 completed -> history exists, no active bookings left
  r = await call('DELETE', `/services/${S1}`, { token: adminToken });
  check('admin removes a service that only has history -> 200 (archived)', r.status === 200 && /history/.test(r.json.message), show(r));
  r = await call('GET', `/services/${S1}`);
  check('archived service is hidden from the public -> 404', r.status === 404);
  r = await call('GET', '/services?limit=50');
  check('archived service is not in the list', !r.json.data.some((s) => s._id === S1));
  r = await call('GET', `/bookings/${B1}`, { token: custA.token });
  check('old booking still shows the archived service title', r.status === 200 && r.json.data.service.title.includes('Test Service'));
  r = await call('POST', '/bookings', { token: custA.token, body: { service: S1, date: D5, timeSlot: '10:00-11:00' } });
  check('archived service cannot be booked -> 404', r.status === 404);
  r = await call('DELETE', `/services/${S_MON}`, { token: provToken });
  check('service without any bookings is deleted completely', r.status === 200 && r.json.message === 'Service deleted' && !(await Service.exists({ _id: S_MON })));
  r = await call('DELETE', `/services/${S_MON}`, { token: provToken });
  check('delete again -> 404', r.status === 404);

  // ====================================================== ADMIN STATS
  console.log('\n--- Admin statistics ---');
  r = await call('GET', '/admin/stats', { token: adminToken });
  const st = r.json.data;
  const statusSum = ['pending', 'confirmed', 'completed', 'rejected', 'cancelled'].reduce((t, k) => t + st.bookings[k], 0);
  check('stats: shape', r.status === 200 && st.users.total >= 8 && st.services.active > 0 && st.categories >= 8 && Array.isArray(st.recentBookings), show(r));
  check('stats: booking statuses add up to the total', statusSum === st.bookings.total, JSON.stringify(st.bookings));
  const dbRevenue = (await Booking.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, t: { $sum: '$price' } } }]))[0].t;
  check('stats: revenue = sum of completed bookings', st.revenue === dbRevenue, `${st.revenue} vs ${dbRevenue}`);
  check('stats: user roles add up', st.users.customers + st.users.providers + st.users.admins === st.users.total);

  // ====================================================== GENERAL ERRORS & HEADERS
  console.log('\n--- General error handling and headers ---');
  r = await call('POST', '/auth/login', { body: '{bad json' });
  check('invalid JSON body -> 400', r.status === 400 && /JSON/.test(r.json.message));
  r = await call('GET', '/nope');
  check('unknown route -> 404 JSON', r.status === 404 && r.json.success === false);
  r = await call('POST', '/auth/register', { body: { name: 'A'.repeat(2 * 1024 * 1024) } });
  check('body larger than 1 MB -> 413', r.status === 413, `${r.status}`);
  r = await call('GET', '/health', { headers: { Origin: 'http://evil.example' } });
  check('CORS: unknown origin -> 403', r.status === 403);
  r = await call('GET', '/health');
  check('helmet: security headers present, x-powered-by hidden', r.headers.get('x-content-type-options') === 'nosniff' && r.headers.get('x-powered-by') === null);

  console.log(`\n${pass} passed, ${fail} failed`);
  await mongoose.disconnect();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST SCRIPT CRASHED', e); process.exit(2); });
