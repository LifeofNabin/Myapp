const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

/**
 * Passport OAuth Configuration
 * Configures Google and GitHub OAuth strategies for authentication
 */

/**
 * Serialize user for session
 * Stores user ID in session
 */
passport.serializeUser((user, done) => {
  done(null, user._id);
});

/**
 * Deserialize user from session
 * Retrieves user from database using stored ID
 */
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

/**
 * Google OAuth Strategy
 * Handles Google authentication flow
 */
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || '/api/auth/google/callback',
      scope: ['profile', 'email'],
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Extract user information from Google profile
        const email = profile.emails[0].value;
        const name = profile.displayName;
        const googleId = profile.id;

        // Check if user already exists
        let user = await User.findOne({ 
          $or: [
            { email: email },
            { google_id: googleId }
          ]
        });

        if (user) {
          // User exists, update Google ID if not set
          if (!user.google_id) {
            user.google_id = googleId;
            await user.save();
          }
          
          console.log(`✅ Existing user logged in via Google: ${email}`);
          return done(null, user);
        }

        // Create new user
        user = await User.create({
          name: name,
          email: email,
          google_id: googleId,
          role: 'student', // Default role for OAuth users
          is_verified: true, // Google emails are already verified
          auth_provider: 'google',
        });

        console.log(`✅ New user created via Google: ${email}`);
        return done(null, user);

      } catch (error) {
        console.error('❌ Google OAuth error:', error);
        return done(error, null);
      }
    }
  )
);

/**
 * GitHub OAuth Strategy
 * Handles GitHub authentication flow
 */
passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
      callbackURL: process.env.GITHUB_CALLBACK_URL || '/api/auth/github/callback',
      scope: ['user:email'],
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Extract user information from GitHub profile
        const email = profile.emails && profile.emails[0] 
          ? profile.emails[0].value 
          : `${profile.username}@github.placeholder.com`; // Fallback if email not public
        
        const name = profile.displayName || profile.username;
        const githubId = profile.id;

        // Check if user already exists
        let user = await User.findOne({ 
          $or: [
            { email: email },
            { github_id: githubId }
          ]
        });

        if (user) {
          // User exists, update GitHub ID if not set
          if (!user.github_id) {
            user.github_id = githubId;
            await user.save();
          }
          
          console.log(`✅ Existing user logged in via GitHub: ${email}`);
          return done(null, user);
        }

        // Create new user
        user = await User.create({
          name: name,
          email: email,
          github_id: githubId,
          role: 'student', // Default role for OAuth users
          is_verified: true, // OAuth emails are considered verified
          auth_provider: 'github',
        });

        console.log(`✅ New user created via GitHub: ${email}`);
        return done(null, user);

      } catch (error) {
        console.error('❌ GitHub OAuth error:', error);
        return done(error, null);
      }
    }
  )
);

/**
 * Helper function to check if OAuth is configured
 */
const isOAuthConfigured = () => {
  const googleConfigured = !!(
    process.env.GOOGLE_CLIENT_ID && 
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  const githubConfigured = !!(
    process.env.GITHUB_CLIENT_ID && 
    process.env.GITHUB_CLIENT_SECRET
  );

  return {
    google: googleConfigured,
    github: githubConfigured,
    any: googleConfigured || githubConfigured
  };
};

module.exports = {
  passport,
  isOAuthConfigured
};