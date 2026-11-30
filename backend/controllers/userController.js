const User = require('../models/User');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');

// PUT /api/users/me  -> a user edits their own profile (name, phone, city only)
exports.updateMe = async (req, res) => {
  const { name, phone, city } = req.body;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (city !== undefined) req.user.city = city;
  await req.user.save();

  res.json({ success: true, message: 'Profile updated', data: req.user });
};

// GET /api/users?search=&role=&isActive=&page=&limit=   (admin)
exports.getUsers = async (req, res) => {
  const { search, role, isActive } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const filter = {};
  if (role) filter.role = role;
  if (isActive === 'true' || isActive === 'false') filter.isActive = isActive === 'true';
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    message: 'Users fetched',
    data: users,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
  });
};

// PATCH /api/users/:id/status   body: { isActive: true | false }   (admin)
exports.setUserStatus = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (user._id.equals(req.user._id)) {
    throw new AppError('You cannot change the status of your own account', 400);
  }

  user.isActive = req.body.isActive;
  await user.save();

  res.json({
    success: true,
    message: user.isActive ? 'User activated' : 'User deactivated',
    data: user,
  });
};
