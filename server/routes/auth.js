const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');

function generateToken(user) {
    return jwt.sign(
        { id: user.id, username: user.username, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: '30d' }
    );
}

function findOrCreateGoogleUser(profile) {
    let user = db.prepare('SELECT * FROM users WHERE google_id = ?').get(profile.id);
    
    if (!user) {
        user = db.prepare('SELECT * FROM users WHERE email = ?').get(profile.emails[0].value);
        
        if (user) {
            db.prepare('UPDATE users SET google_id = ?, avatar = ? WHERE id = ?')
                .run(profile.id, profile.photos?.[0]?.value || '', user.id);
            user.google_id = profile.id;
            user.avatar = profile.photos?.[0]?.value;
        } else {
            const id = uuidv4();
            db.prepare('INSERT INTO users (id, username, email, google_id, avatar) VALUES (?, ?, ?, ?, ?)')
                .run(id, profile.displayName, profile.emails[0].value, profile.id, profile.photos?.[0]?.value || '');
            user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        }
    }
    return user;
}

// Google OAuth Routes
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get('/google/callback', 
    passport.authenticate('google', { failureRedirect: '/login' }),
    (req, res) => {
        const token = generateToken(req.user);
        res.redirect(`${process.env.CLIENT_URL}?token=${token}&user=${encodeURIComponent(JSON.stringify({
            id: req.user.id,
            username: req.user.username,
            email: req.user.email,
            avatar: req.user.avatar
        }))}`);
    }
);

// Email/Password Auth
router.post('/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({ error: 'All fields required' });
        }

        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const userId = uuidv4();

        db.prepare('INSERT INTO users (id, username, email, password) VALUES (?, ?, ?, ?)')
            .run(userId, username, email, hashedPassword);

        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        const token = generateToken(user);

        res.status(201).json({ token, user: { id: userId, username, email } });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password required' });
        }

        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (!user || !user.password) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = generateToken(user);

        res.json({ 
            token, 
            user: { 
                id: user.id, 
                username: user.username, 
                email: user.email,
                avatar: user.avatar 
            } 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/me', (req, res) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = db.prepare('SELECT id, username, email, avatar, created_at FROM users WHERE id = ?').get(decoded.id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json(user);
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

module.exports = router;
