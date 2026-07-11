require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('./server/db/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Passport Google OAuth (only if credentials are configured)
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
    console.log('⚠️  Google OAuth not configured. Email/password auth only.');
    console.log('   To enable Google auth, add credentials to .env file\n');
}

app.use(cors());
app.use(express.json());
app.use(passport.initialize());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api/auth', require('./server/routes/auth'));
app.use('/api/schedules', require('./server/routes/schedules'));
app.use('/api/tracking', require('./server/routes/tracking'));

// Google OAuth routes (only if configured)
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
                id: req.user.id,
                username: req.user.username,
                email: req.user.email,
                avatar: req.user.avatar
            }))}`);
        }
    );
} else {
    app.get('/auth/google', (req, res) => {
        res.status(503).json({ error: 'Google OAuth not configured' });
    });
}

// SPA fallback
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🔥 Dopamine Detox Tracker running at http://0.0.0.0:${PORT}\n`);
});
