const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const auth = require('../middleware/auth');

const SCHEDULE_TEMPLATES = [
    {
        key: 'student_focus',
        name: 'Student Focus',
        description: 'Optimized for students with classes 8AM-1PM. Includes trading study, deep work, and recovery time.',
        icon: '📚',
        color: '#6366f1',
        items: [
            { time: '05:30', name: 'Wake Up', description: 'No phone, hydrate immediately', category: 'morning' },
            { time: '05:35', name: 'Meditation', description: '10-15 min mindfulness', category: 'wellness' },
            { time: '05:50', name: 'Journal + Intentions', description: 'Write 3 goals for today', category: 'wellness' },
            { time: '06:00', name: 'Cold Shower', description: '2-3 min cold exposure', category: 'wellness' },
            { time: '06:15', name: 'Exercise', description: '30-40 min home workout', category: 'fitness' },
            { time: '07:00', name: 'Healthy Breakfast', description: 'No screens, eat mindfully', category: 'morning' },
            { time: '07:30', name: 'Review Schedule', description: 'Plan the day ahead', category: 'morning' },
            { time: '08:00', name: 'Classes Begin', description: 'Focus on learning', category: 'work' },
            { time: '13:10', name: 'Classes End', description: 'Mindful lunch break', category: 'morning' },
            { time: '13:30', name: 'Rest', description: '15 min power nap or relax', category: 'break' },
            { time: '14:00', name: 'Deep Work 1', description: 'Trading study / Analysis', category: 'work' },
            { time: '15:30', name: 'Break', description: 'Walk, stretch, no phone', category: 'break' },
            { time: '15:45', name: 'Trading Session', description: 'XAUUSD/Forex/Crypto', category: 'work' },
            { time: '17:15', name: 'Learning', description: 'Courses, reading, skills', category: 'work' },
            { time: '18:00', name: 'Nature Walk', description: '30 min outdoor time', category: 'wellness' },
            { time: '18:30', name: 'Cook + Dinner', description: 'Prepare healthy meal', category: 'evening' },
            { time: '19:30', name: 'Social Time', description: 'Family/friends, no screens', category: 'evening' },
            { time: '20:30', name: 'Deep Work 2', description: 'Side projects / Skills', category: 'work' },
            { time: '22:00', name: 'Wind Down', description: 'Reading, stretching', category: 'evening' },
            { time: '22:30', name: 'Evening Journal', description: 'Reflect, gratitude', category: 'wellness' },
            { time: '23:00', name: 'Sleep Prep', description: 'No screens, prepare bed', category: 'evening' },
            { time: '23:30', name: 'Sleep', description: '6 hours rest', category: 'evening' }
        ]
    },
    {
        key: 'trader_schedule',
        name: 'Trader\'s Day',
        description: 'Built for forex/gold traders. Focus on London & NY sessions, trade review, and mental discipline.',
        icon: '📈',
        color: '#22c55e',
        items: [
            { time: '05:00', name: 'Wake Up', description: 'Hydrate, no phone', category: 'morning' },
            { time: '05:15', name: 'Market Analysis', description: 'Review charts, key levels', category: 'work' },
            { time: '06:00', name: 'Exercise', description: 'Morning workout', category: 'fitness' },
            { time: '06:45', name: 'Cold Shower', description: 'Cold exposure', category: 'wellness' },
            { time: '07:00', name: 'Breakfast', description: 'Healthy meal, no screens', category: 'morning' },
            { time: '07:30', name: 'Pre-Market Prep', description: 'Set alerts, plan entries', category: 'work' },
            { time: '08:00', name: 'London Session', description: 'XAUUSD primary focus', category: 'work' },
            { time: '12:00', name: 'Break + Lunch', description: 'Step away, eat, rest', category: 'break' },
            { time: '13:30', name: 'NY Session', description: 'High volatility period', category: 'work' },
            { time: '16:00', name: 'Trade Review', description: 'Journal all trades', category: 'work' },
            { time: '17:00', name: 'Learning', description: 'Study strategies, backtest', category: 'work' },
            { time: '18:00', name: 'Exercise/Walk', description: 'Decompress, move', category: 'fitness' },
            { time: '19:00', name: 'Dinner', description: 'Cook and eat mindfully', category: 'evening' },
            { time: '20:00', name: 'Personal Time', description: 'Hobbies, social, relax', category: 'evening' },
            { time: '21:30', name: 'Next Day Prep', description: 'Plan tomorrow, set alerts', category: 'evening' },
            { time: '22:00', name: 'Wind Down', description: 'No screens, reading', category: 'evening' },
            { time: '23:00', name: 'Sleep', description: 'Rest for tomorrow', category: 'evening' }
        ]
    },
    {
        key: 'mental_health',
        name: 'Mental Reset',
        description: 'Gentle pace for anxiety, depression, burnout. Focus on self-care, therapy habits, and gradual recovery.',
        icon: '🧘',
        color: '#a855f7',
        items: [
            { time: '06:30', name: 'Wake Gently', description: 'No alarm stress, soft light', category: 'morning' },
            { time: '06:45', name: 'Gratitude Journal', description: 'Write 3 things grateful for', category: 'wellness' },
            { time: '07:00', name: 'Meditation', description: '20 min guided or silent', category: 'wellness' },
            { time: '07:30', name: 'Gentle Movement', description: 'Yoga or stretching', category: 'fitness' },
            { time: '08:00', name: 'Healthy Breakfast', description: 'Nutritious, no screens', category: 'morning' },
            { time: '09:00', name: 'Therapy/Reading', description: 'Self-help content', category: 'wellness' },
            { time: '10:00', name: 'Creative Time', description: 'Art, music, writing', category: 'work' },
            { time: '12:00', name: 'Nature Time', description: 'Walk in park, sunlight', category: 'wellness' },
            { time: '12:30', name: 'Lunch', description: 'Mindful eating', category: 'morning' },
            { time: '13:30', name: 'Rest/Nap', description: 'Listen to body', category: 'break' },
            { time: '15:00', name: 'Learning', description: 'Positive, inspiring content', category: 'work' },
            { time: '17:00', name: 'Social Connection', description: 'Call a friend, connect', category: 'evening' },
            { time: '18:00', name: 'Exercise', description: 'Walk or light gym', category: 'fitness' },
            { time: '19:00', name: 'Dinner', description: 'Healthy, enjoyable meal', category: 'evening' },
            { time: '20:00', name: 'Relaxation', description: 'Read, puzzle, hobby', category: 'evening' },
            { time: '21:30', name: 'Evening Routine', description: 'Prepare for sleep', category: 'evening' },
            { time: '22:00', name: 'Sleep', description: '7-8 hours rest', category: 'evening' }
        ]
    },
    {
        key: 'nofap_discipline',
        name: 'NoFap Discipline',
        description: 'Specifically designed to break porn/masturbation addiction. Includes urge management, cold exposure, and accountability.',
        icon: '💪',
        color: '#ef4444',
        items: [
            { time: '05:30', name: 'Wake Up', description: 'Immediately get out of bed', category: 'morning' },
            { time: '05:35', name: 'Urge Check', description: 'Rate urge 1-10, journal it', category: 'wellness' },
            { time: '05:45', name: 'Meditation', description: '15 min mindfulness', category: 'wellness' },
            { time: '06:00', name: 'Cold Shower', description: '3-5 min cold, kills urges', category: 'wellness' },
            { time: '06:10', name: 'Exercise', description: '40 min intense workout', category: 'fitness' },
            { time: '07:00', name: 'Breakfast', description: 'High protein, no screens', category: 'morning' },
            { time: '07:30', name: 'Affirmations', description: 'Read commitment statement', category: 'wellness' },
            { time: '08:00', name: 'Deep Work', description: 'Productive task, stay busy', category: 'work' },
            { time: '12:00', name: 'Lunch', description: 'Healthy meal', category: 'morning' },
            { time: '13:00', name: 'Accountability', description: 'Check in with partner/app', category: 'wellness' },
            { time: '14:00', name: 'Deep Work 2', description: 'Another focused session', category: 'work' },
            { time: '16:00', name: 'Exercise/Walk', description: 'Physical activity', category: 'fitness' },
            { time: '17:00', name: 'Learning', description: 'Self-improvement content', category: 'work' },
            { time: '18:30', name: 'Dinner', description: 'Cook healthy meal', category: 'evening' },
            { time: '19:30', name: 'Social Time', description: 'Be around people', category: 'evening' },
            { time: '21:00', name: 'Wind Down', description: 'No screens, reading', category: 'evening' },
            { time: '22:00', name: 'Evening Review', description: 'Journal urges, wins', category: 'wellness' },
            { time: '22:30', name: 'Sleep Prep', description: 'Phone outside bedroom', category: 'evening' },
            { time: '23:00', name: 'Sleep', description: '7+ hours rest', category: 'evening' }
        ]
    },
    {
        key: 'minimalist',
        name: 'Minimalist',
        description: 'Simple morning and evening routines only. Great for starting out or those who prefer flexibility.',
        icon: '✨',
        color: '#f59e0b',
        items: [
            { time: '06:00', name: 'Wake Up', description: 'No phone first hour', category: 'morning' },
            { time: '06:15', name: 'Meditate', description: '10 min', category: 'wellness' },
            { time: '06:30', name: 'Exercise', description: '20-30 min', category: 'fitness' },
            { time: '07:00', name: 'Breakfast', description: 'Healthy', category: 'morning' },
            { time: '21:00', name: 'Wind Down', description: 'No screens', category: 'evening' },
            { time: '22:00', name: 'Journal', description: '5 min reflection', category: 'wellness' },
            { time: '23:00', name: 'Sleep', description: 'Rest', category: 'evening' }
        ]
    }
];

// Get all templates
router.get('/templates', auth, (req, res) => {
    res.json(SCHEDULE_TEMPLATES);
});

// Get user's schedules
router.get('/', auth, (req, res) => {
    const schedules = db.prepare('SELECT * FROM schedules WHERE user_id = ? ORDER BY is_active DESC, created_at DESC').all(req.user.id);
    res.json(schedules);
});

// Create schedule from template
router.post('/from-template', auth, (req, res) => {
    const { templateKey } = req.body;
    const template = SCHEDULE_TEMPLATES.find(t => t.key === templateKey);
    
    if (!template) {
        return res.status(400).json({ error: 'Template not found' });
    }

    const existing = db.prepare('SELECT id FROM schedules WHERE user_id = ? AND template_key = ?').get(req.user.id, templateKey);
    if (existing) {
        db.prepare('UPDATE schedules SET is_active = 1 WHERE id = ?').run(existing.id);
        
        const items = db.prepare('SELECT * FROM schedule_items WHERE schedule_id = ?').all(existing.id);
        if (items.length === 0) {
            const insertItem = db.prepare('INSERT INTO schedule_items (id, schedule_id, time, name, description, category, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
            template.items.forEach((item, i) => {
                insertItem.run(uuidv4(), existing.id, item.time, item.name, item.description, item.category, i);
            });
        }
        
        return res.json({ id: existing.id, name: template.name, isNew: false });
    }

    const scheduleId = uuidv4();
    db.prepare('INSERT INTO schedules (id, user_id, name, is_active, template_key) VALUES (?, ?, ?, 1, ?)')
        .run(scheduleId, req.user.id, template.name, templateKey);

    const insertItem = db.prepare('INSERT INTO schedule_items (id, schedule_id, time, name, description, category, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
    template.items.forEach((item, i) => {
        insertItem.run(uuidv4(), scheduleId, item.time, item.name, item.description, item.category, i);
    });

    res.status(201).json({ id: scheduleId, name: template.name, isNew: true });
});

// Create custom schedule
router.post('/', auth, (req, res) => {
    const { name, items } = req.body;
    
    if (!name || !items?.length) {
        return res.status(400).json({ error: 'Name and items required' });
    }

    const scheduleId = uuidv4();
    db.prepare('INSERT INTO schedules (id, user_id, name) VALUES (?, ?, ?)').run(scheduleId, req.user.id, name);

    const insertItem = db.prepare('INSERT INTO schedule_items (id, schedule_id, time, name, description, category, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
    items.forEach((item, i) => {
        insertItem.run(uuidv4(), scheduleId, item.time, item.name, item.description || '', item.category || 'general', i);
    });

    res.status(201).json({ id: scheduleId, name });
});

// Set active schedule
router.put('/:id/activate', auth, (req, res) => {
    db.prepare('UPDATE schedules SET is_active = 0 WHERE user_id = ?').run(req.user.id);
    db.prepare('UPDATE schedules SET is_active = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
});

// Delete schedule
router.delete('/:id', auth, (req, res) => {
    const schedule = db.prepare('SELECT * FROM schedules WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!schedule) return res.status(404).json({ error: 'Not found' });
    
    db.prepare('DELETE FROM schedule_items WHERE schedule_id = ?').run(req.params.id);
    db.prepare('DELETE FROM schedules WHERE id = ?').run(req.params.id);
    
    if (schedule.is_active) {
        const another = db.prepare('SELECT id FROM schedules WHERE user_id = ? LIMIT 1').get(req.user.id);
        if (another) db.prepare('UPDATE schedules SET is_active = 1 WHERE id = ?').run(another.id);
    }
    
    res.json({ success: true });
});

// Get active schedule with items
router.get('/active', auth, (req, res) => {
    const schedule = db.prepare('SELECT * FROM schedules WHERE user_id = ? AND is_active = 1').get(req.user.id);
    if (!schedule) return res.json(null);

    const items = db.prepare('SELECT * FROM schedule_items WHERE schedule_id = ? ORDER BY sort_order').all(schedule.id);
    res.json({ ...schedule, items });
});

// Update schedule item
router.put('/items/:id', auth, (req, res) => {
    const { time, name, description, category } = req.body;
    db.prepare('UPDATE schedule_items SET time = ?, name = ?, description = ?, category = ? WHERE id = ?')
        .run(time, name, description || '', category || 'general', req.params.id);
    res.json({ success: true });
});

// Delete schedule item
router.delete('/items/:id', auth, (req, res) => {
    db.prepare('DELETE FROM schedule_items WHERE id = ?').run(req.params.id);
    res.json({ success: true });
});

// Add schedule item
router.post('/:id/items', auth, (req, res) => {
    const { time, name, description, category } = req.body;
    const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM schedule_items WHERE schedule_id = ?').get(req.params.id)?.max || 0;
    
    const itemId = uuidv4();
    db.prepare('INSERT INTO schedule_items (id, schedule_id, time, name, description, category, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(itemId, req.params.id, time, name, description || '', category || 'general', maxOrder + 1);
    
    res.status(201).json({ id: itemId });
});

module.exports = router;
