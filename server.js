require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('./server/db/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Security
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

// Performance
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests' }
});
app.use('/api/', limiter);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts' }
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Too many registration attempts' }
});

// CORS
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json({ limit: '1mb' }));

// Cache static files
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '7d' : 0,
  etag: true,
  immutable: true,
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    if (path.endsWith('.webmanifest')) res.setHeader('Content-Type', 'application/manifest+json');
  }
}));

// Passport Google OAuth
const googleConfigured = process.env.GOOGLE_CLIENT_ID &&
                         process.env.GOOGLE_CLIENT_SECRET &&
                         process.env.GOOGLE_CLIENT_ID !== 'your_google_client_id_here';

if (googleConfigured) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL
  }, (accessToken, refreshToken, profile, done) => {
    try {
      let user = db.prepare('SELECT * FROM users WHERE google_id = ?').get(profile.id);
      if (!user) {
        const email = profile.emails[0].value;
        user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (user) {
          db.prepare('UPDATE users SET google_id = ?, avatar = ? WHERE id = ?')
            .run(profile.id, profile.photos?.[0]?.value || '', user.id);
          user.google_id = profile.id;
          user.avatar = profile.photos?.[0]?.value;
        } else {
          const { v4: uuidv4 } = require('uuid');
          const id = uuidv4();
          db.prepare('INSERT INTO users (id, username, email, google_id, avatar) VALUES (?, ?, ?, ?, ?)')
            .run(id, profile.displayName, email, profile.id, profile.photos?.[0]?.value || '');
          user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        }
      }
      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }));
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser((id, done) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    done(null, user);
  });
} else {
  console.log('Email/password auth active');
}

app.use(passport.initialize());

// Rate limit auth endpoints separately
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/register', registerLimiter);

// API Routes
app.use('/api/auth', require('./server/routes/auth'));
app.use('/api/schedules', require('./server/routes/schedules'));
app.use('/api/tracking', require('./server/routes/tracking'));

// Google OAuth routes
if (googleConfigured) {
  app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
  app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/' }),
    (req, res) => {
      const jwt = require('jsonwebtoken');
      const token = jwt.sign(
        { id: req.user.id, username: req.user.username, email: req.user.email },
        process.env.JWT_SECRET,
        { expiresIn: '30d' }
      );
      res.redirect(`/?token=${token}&user=${encodeURIComponent(JSON.stringify({
        id: req.user.id, username: req.user.username,
        email: req.user.email, avatar: req.user.avatar
      }))}`);
    }
  );
} else {
  app.get('/auth/google', (req, res) => {
    res.status(503).json({ error: 'Google OAuth not configured' });
  });
}

// PWA manifest
app.get('/manifest.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'manifest.json'));
});

// Service worker
app.get('/sw.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n\u{1F525} Detox Tracker running on port ${PORT}\n`);
});
