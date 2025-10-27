// backend/middleware/auth.js

const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Authentication Middleware
 * Handles JWT token verification and role-based access control
 */

// ============================================
// JWT AUTHENTICATION MIDDLEWARE
// ============================================

/**
 * Authenticate user using JWT token
 * Verifies access token from Authorization header
 * Attaches user object to request
 */
const authenticateToken = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ 
        message: 'Access token required',
        code: 'TOKEN_MISSING'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    // Get user from database
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      return res.status(401).json({ 
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      });
    }

    // Check if user is active
    if (!user.is_active) {
      return res.status(403).json({ 
        message: 'Account is deactivated',
        code: 'ACCOUNT_DEACTIVATED'
      });
    }

    // Attach user to request
    req.user = user;
    next();

  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        message: 'Invalid token',
        code: 'INVALID_TOKEN'
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        message: 'Token expired',
        code: 'TOKEN_EXPIRED',
        expiredAt: error.expiredAt
      });
    }

    console.error('❌ Authentication error:', error);
    return res.status(500).json({ 
      message: 'Authentication failed',
      code: 'AUTH_ERROR'
    });
  }
};

// ============================================
// ROLE-BASED ACCESS CONTROL
// ============================================

/**
 * Require specific role(s) to access route
 * Must be used after authenticateToken middleware
 * @param {...string} roles - Allowed roles (e.g., 'student', 'teacher')
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    // Check if user is authenticated
    if (!req.user) {
      return res.status(401).json({ 
        message: 'Authentication required',
        code: 'NOT_AUTHENTICATED'
      });
    }

    // Check if user has required role
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Access denied. Required role: ${roles.join(' or ')}`,
        code: 'INSUFFICIENT_PERMISSIONS',
        userRole: req.user.role,
        requiredRoles: roles
      });
    }

    next();
  };
};

// ============================================
// OPTIONAL AUTHENTICATION
// ============================================

/**
 * Optional authentication middleware
 * Attaches user to request if token is valid, but doesn't require it
 * Useful for routes that work differently for authenticated/unauthenticated users
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      // No token provided, continue without user
      return next();
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.userId).select('-password');

    if (user && user.is_active) {
      req.user = user;
    }

    next();
  } catch (error) {
    // Token invalid or expired, continue without user
    next();
  }
};

// ============================================
// EMAIL VERIFICATION CHECK
// ============================================

/**
 * Require email verification
 * Must be used after authenticateToken middleware
 */
const requireVerified = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      message: 'Authentication required',
      code: 'NOT_AUTHENTICATED'
    });
  }

  if (!req.user.is_verified) {
    return res.status(403).json({ 
      message: 'Email verification required',
      code: 'EMAIL_NOT_VERIFIED',
      email: req.user.email
    });
  }

  next();
};

// ============================================
// ACCOUNT OWNERSHIP CHECK
// ============================================

/**
 * Verify that the authenticated user owns the resource
 * Checks if req.user._id matches req.params.userId
 */
const requireOwnership = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ 
      message: 'Authentication required',
      code: 'NOT_AUTHENTICATED'
    });
  }

  const resourceUserId = req.params.userId || req.body.userId;

  if (!resourceUserId) {
    return res.status(400).json({ 
      message: 'User ID not provided',
      code: 'USERID_MISSING'
    });
  }

  if (req.user._id.toString() !== resourceUserId.toString()) {
    return res.status(403).json({ 
      message: 'Access denied. You can only access your own resources',
      code: 'NOT_OWNER'
    });
  }

  next();
};

// ============================================
// RATE LIMITING HELPER
// ============================================

/**
 * Attach user ID to request for rate limiting
 * Used with rate limiting middleware
 */
const attachUserIdForRateLimit = (req, res, next) => {
  if (req.user) {
    req.userId = req.user._id.toString();
  } else {
    req.userId = req.ip; // Use IP for unauthenticated requests
  }
  next();
};

// ============================================
// TOKEN GENERATION HELPERS
// ============================================

/**
 * Generate access token
 * @param {Object} user - User object
 * @returns {string} JWT access token
 */
const generateAccessToken = (user) => {
  const payload = {
    userId: user._id,
    email: user.email,
    role: user.role
  };

  return jwt.sign(
    payload,
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '30m' }
  );
};

/**
 * Generate refresh token
 * @param {Object} user - User object
 * @returns {string} JWT refresh token
 */
const generateRefreshToken = (user) => {
  const payload = {
    userId: user._id,
    email: user.email
  };

  return jwt.sign(
    payload,
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
  );
};

/**
 * Verify refresh token
 * @param {string} token - Refresh token
 * @returns {Object} Decoded token payload
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

// ============================================
// EXPORTS
// ============================================

module.exports = {
  // Main middleware
  authenticateToken,
  requireRole,
  optionalAuth,
  requireVerified,
  requireOwnership,
  attachUserIdForRateLimit,
  
  // Token helpers
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken
};