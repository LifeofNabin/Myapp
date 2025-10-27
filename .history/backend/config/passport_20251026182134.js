// backend/config/passport.js

import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import User from '../models/User.js';

/**
 * Passport OAuth Configuration
 * Configures Google and GitHub OAuth strategies for authentication
 */

// ============================================
// SERIALIZE & DESERIALIZE USER
// ============================================

passport.serializeUser((user, done) => {
  done(null, user._id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// ============================================
// GOOGLE OAUTH STRATEGY
// ============================================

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
        const email = profile.emails[0].value;
        const name = profile.displayName;
        const googleId = profile.id;

        let user = await User.findOne({ 
          $or: [
            { email: email },
            { google_id: googleId }
          ]
        });

        if (user) {
          if (!user.google_id) {
            user.google_id = googleId;
            await user.save();
          }
          
          console.log(`✅ Existing user logged in via Google: ${email}`);
          return done(null, user);
        }

        user = await User.create({
          name: name,
          email: email,
          google_id: googleId,
          role: 'student',
          is_verified: true,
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

// ============================================
// GITHUB OAUTH STRATEGY
// ============================================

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
        const email = profile.emails && profile.emails[0] 
          ? profile.emails[0].value 
          : `${profile.username}@github.placeholder.com`;
        
        const name = profile.displayName || profile.username;
        const githubId = profile.id;

        let user = await User.findOne({ 
          $or: [
            { email: email },
            { github_id: githubId }
          ]
        });

        if (user) {
          if (!user.github_id) {
            user.github_id = githubId;
            await user.save();
          }
          
          console.log(`✅ Existing user logged in via GitHub: ${email}`);
          return done(null, user);
        }

        user = await User.create({
          name: name,
          email: email,
          github_id: githubId,
          role: 'student',
          is_verified: true,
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

export default passport;