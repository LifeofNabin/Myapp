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
  try {
    // Debug: Log what we received
    console.log('🔍 saveRefreshToken called with:', {
      userId,
      userIdType: typeof userId,
      isObjectId: userId instanceof mongoose.Types.ObjectId
    });

    // Validate userId
    if (!userId) {
      throw new Error('userId is required');
    }

    // Handle different userId formats
    let userObjectId;
    
    if (userId instanceof mongoose.Types.ObjectId) {
      // Already an ObjectId
      userObjectId = userId;
    } else if (typeof userId === 'string' && mongoose.Types.ObjectId.isValid(userId)) {
      // Valid ObjectId string
      userObjectId = new mongoose.Types.ObjectId(userId);
    } else {
      // Invalid format
      throw new Error(`Invalid userId format: ${userId} (type: ${typeof userId})`);
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const refreshTokenDoc = await RefreshToken.create({
      user_id: userObjectId,
      token,
      expires_at: expiresAt,
      created_by_ip: ip || 'unknown'
    });

    console.log('✅ Refresh token saved successfully');
    return refreshTokenDoc;
  } catch (error) {
    console.error('❌ Error in saveRefreshToken:', error);
    throw error;
  }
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
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, password, name, role } = req.body;

      // Check if user already exists
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ message: 'Email already registered' });
      }

      // Create new user
      const user = await User.create({ email, password, name, role });

      // Debug: Check what was created
      console.log('✅ User created:', {
        _id: user._id,
        _idType: typeof user._id,
        isObjectId: user._id instanceof mongoose.Types.ObjectId,
        email: user.email,
        role: user.role
      });

      // Generate tokens
      const { accessToken, refreshToken } = generateTokens(user);
      
      // Save refresh token with explicit user._id
      await saveRefreshToken(user._id, refreshToken, req.ip);

      res.status(201).json({
        message: 'Registration successful',
        user: { 
          _id: user._id.toString(), // Convert to string for JSON response
          name: user.name, 
          email: user.email, 
          role: user.role 
        },
        accessToken,
        refreshToken,
      });
    } catch (error) {
      console.error('❌ Registration error:', error);
      res.status(500).json({ 
        message: 'Registration failed', 
        error: error.message 
      });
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
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, password } = req.body;

      const user = await User.findOne({ email });
      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      user.last_login = new Date();
      await user.save();

      const { accessToken, refreshToken } = generateTokens(user);
      await saveRefreshToken(user._id, refreshToken, req.ip);

      res.json({
        message: 'Login successful',
        user: { 
          _id: user._id, 
          name: user.name, 
          email: user.email, 
          role: user.role 
        },
        accessToken,
        refreshToken,
      });
    } catch (error) {
      console.error('Login error:', error);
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
    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token required' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    // Convert decoded.id to ObjectId if it's a string
    const userObjectId = typeof decoded.id === 'string'
      ? new mongoose.Types.ObjectId(decoded.id)
      : decoded.id;

    const tokenDoc = await RefreshToken.findOne({
      token: refreshToken,
      user_id: userObjectId
    });

    if (!tokenDoc) {
      return res.status(403).json({ message: 'Invalid refresh token' });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(403).json({ message: 'User not found' });
    }

    const accessToken = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRY || '30m' }
    );

    res.json({ accessToken });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(403).json({ message: 'Refresh token expired' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(403).json({ message: 'Invalid refresh token' });
    }
    next(error);
  }
});

// ---------------------------
// LOGOUT
// ---------------------------
router.post('/logout', authenticateToken, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await RefreshToken.deleteOne({ token: refreshToken });
    }
    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    next(error);
  }
});

// ---------------------------
// OAUTH (Google & GitHub)
// ---------------------------
const createOAuthTokens = async (user, ip) => {
  const { accessToken, refreshToken } = generateTokens(user);
  await saveRefreshToken(user._id, refreshToken, ip);
  return { accessToken, refreshToken };
};

// Google OAuth
router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  async (req, res, next) => {
    try {
      const { accessToken, refreshToken } = await createOAuthTokens(req.user, req.ip);
      res.redirect(
        `${process.env.FRONTEND_URL}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`
      );
    } catch (error) {
      console.error('Google OAuth callback error:', error);
      next(error);
    }
  }
);

// GitHub OAuth
router.get(
  '/github',
  passport.authenticate('github', { scope: ['user:email'] })
);

router.get(
  '/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: '/login' }),
  async (req, res, next) => {
    try {
      const { accessToken, refreshToken } = await createOAuthTokens(req.user, req.ip);
      res.redirect(
        `${process.env.FRONTEND_URL}/auth/callback?accessToken=${accessToken}&refreshToken=${refreshToken}`
      );
    } catch (error) {
      console.error('GitHub OAuth callback error:', error);
      next(error);
    }
  }
);

// ---------------------------
// GET CURRENT USER
// ---------------------------
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    // Fetch fresh user data from database
    const user = await User.findById(req.user.id).select('-password -__v');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get current user error:', error);
    next(error);
  }
});

// ---------------------------
// FORGOT PASSWORD (Optional - for future use)
// ---------------------------
router.post(
  '/forgot-password',
  [body('email').isEmail().normalizeEmail()],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email } = req.body;
      const user = await User.findOne({ email });

      if (!user) {
        // Don't reveal whether email exists
        return res.json({ message: 'If that email exists, a password reset link has been sent.' });
      }

      // TODO: Implement password reset token generation and email sending
      // For now, just return success message
      res.json({ message: 'If that email exists, a password reset link has been sent.' });
    } catch (error) {
      console.error('Forgot password error:', error);
      next(error);
    }
  }
);

// ---------------------------
// CHANGE PASSWORD
// ---------------------------
router.post(
  '/change-password',
  authenticateToken,
  [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 6 }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { currentPassword, newPassword } = req.body;
      const user = await User.findById(req.user.id);

      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({ message: 'Current password is incorrect' });
      }

      user.password = newPassword;
      await user.save();

      // Invalidate all refresh tokens for security
      await RefreshToken.deleteMany({ user_id: user._id });

      res.json({ message: 'Password changed successfully. Please login again.' });
    } catch (error) {
      console.error('Change password error:', error);
      next(error);
    }
  }
);

export default router;