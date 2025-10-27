import express from 'express';
import jwt from 'jsonwebtoken';
import passport from 'passport';
import mongoose from 'mongoose';
import { body, validationResult } from 'express-validator';

import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// ---------------------------
// Helper: Generate access & refresh tokens
// ---------------------------
const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user._id, email: user.email, role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '30m' }
  );

  const refreshToken = jwt.sign(
    { id: user._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
  );

  return { accessToken, refreshToken };
};

// ---------------------------
// Helper: Save refresh token
// ---------------------------
const saveRefreshToken = async (userId, token, ip) => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  return await RefreshToken.create({
    // FIX: Must use 'new' for Mongoose ObjectId constructor
    user_id: new mongoose.Types.ObjectId(userId), 
    token,
    expires_at: expiresAt,
    created_by_ip: ip
  });
};

// ---------------------------
// REGISTER
// ---------------------------
router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('name').trim().notEmpty(),
    body('role').isIn(['student', 'teacher']),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { email, password, name, role } = req.body;

      const existingUser = await User.findOne({ email });
      if (existingUser) return res.status(400).json({ message: 'Email already registered' });

      const user = await User.create({ email, password, name, role });

      const { accessToken, refreshToken } = generateTokens(user);
      // Calls saveRefreshToken, which now has the FIX
      await saveRefreshToken(user._id, refreshToken, req.ip); 

      res.status(201).json({
        message: 'Registration successful',
        user: { _id: user._id, name: user.name, email: user.email, role: user.role },
        accessToken,
        refreshToken,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ---------------------------
// LOGIN
// ---------------------------
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { email, password } = req.body;

      const user = await User.findOne({ email });
      if (!user) return res.status(401).json({ message: 'Invalid credentials' });

      const isMatch = await user.comparePassword(password);
      if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

      user.last_login = new Date();
      await user.save();

      const { accessToken, refreshToken } = generateTokens(user);
      // Calls saveRefreshToken, which now has the FIX
      await saveRefreshToken(user._id, refreshToken, req.ip); 

      res.json({
        message: 'Login successful',
        user: { _id: user._id, name: user.name, email: user.email, role: user.role },
        accessToken,
        refreshToken,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ---------------------------
// REFRESH TOKEN
// ---------------------------
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ message: 'Refresh token required' });

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    const tokenDoc = await RefreshToken.findOne({
      token: refreshToken,
      // FIX: Must use 'new' for Mongoose ObjectId constructor
      user_id: new mongoose.Types.ObjectId(decoded.id) 
    });

    if (!tokenDoc) return res.status(403).json({ message: 'Invalid refresh token' });

    const user = await User.findById(decoded.id);
    if (!user) return res.status(403).json({ message: 'User not found' });

    const accessToken = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRY || '30m' }
    );

    res.json({ accessToken });
  } catch (error) {
    if (error.name === 'TokenExpiredError') return res.status(403).json({ message: 'Refresh token expired' });
    next(error);
  }
});

// ---------------------------
// LOGOUT
// ---------------------------
router.post('/logout', authenticateToken, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) await RefreshToken.deleteOne({ token: refreshToken });
    res.json({ message: 'Logout successful' });
  } catch (error) {
    next(error);
  }
});

// ---------------------------
// OAUTH (Google & GitHub)
// ---------------------------
const createOAuthTokens = async (user, ip) => {
  const { accessToken, refreshToken } = generateTokens(user);
  // Calls saveRefreshToken, which now has the FIX
  await saveRefreshToken(user._id, refreshToken, ip); 
  return { accessToken, refreshToken };
};

// Google OAuth
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  async (req, res, next) => {
    try {
      const { accessToken, refreshToken } = await createOAuthTokens(req.user, req.ip);
      res.redirect(`${process.env.FRONTEND_URL}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`);
    } catch (error) {
      next(error);
    }
  }
);

// GitHub OAuth
router.get('/github', passport.authenticate('github', { scope: ['user:email'] }));
router.get(
  '/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: '/login' }),
  async (req, res, next) => {
    try {
      const { accessToken, refreshToken } = await createOAuthTokens(req.user, req.ip);
      res.redirect(`${process.env.FRONTEND_URL}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`);
    } catch (error) {
      next(error);
    }
  }
);

// ---------------------------
// GET CURRENT USER
// ---------------------------
router.get('/me', authenticateToken, (req, res) => {
  // Ensure the returned user object is clean
  const user = req.user.toObject ? req.user.toObject() : req.user;
  // Remove sensitive fields if they exist on the object
  delete user.password; 
  delete user.__v; 
  
  res.json({ user });
});

export default router;