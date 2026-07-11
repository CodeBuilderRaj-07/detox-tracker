const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const auth = require('../middleware/auth');

const DEFAULT_AVOID_LIST = [
    { name: 'Social Media', icon: '📱', description: 'Instagram, TikTok, Twitter, Reddit' },
    { name: 'Pornography', icon: '🚫', description: 'Complete avoidance' },
    { name: 'Junk Food', icon: '🍔', description: 'Processed, sugary foods' },
    { name: 'News/Doom Scrolling', icon: '📰', description: 'No news consumption' },
    { name: 'Video Games', icon: '🎮', description: 'No gaming today' },
    { name: 'Excessive Trading', icon: '📈', description: 'No overtrading or revenge trades' },
    { name: 'Gossip', icon: '💬', description: 'Positive conversations only' },
    { name: 'Complaining', icon: '😤', description: 'Focus on solutions' }
];

// Get daily data
router.get('/daily/:date', auth, (req, res) => {
    const { date } = req.params;
    const userId = req.user.id;

    let dailyLog = db.prepare('SELECT * FROM daily_logs WHERE user_id = ? AND date = ?').get(userId, date);
    if (!dailyLog) {
        const logId = uuidv4();
        db.prepare('INSERT INTO daily_logs (id, user_id, date) VALUES (?, ?, ?)').run(logId, userId, date);
        dailyLog = db.prepare('SELECT * FROM daily_logs WHERE id = ?').get(logId);
    }

    const completedTasks = db.prepare('SELECT * FROM completed_tasks WHERE user_id = ? AND date = ?').all(userId, date);
    const customHabits = db.prepare('SELECT * FROM custom_habits WHERE user_id = ?').all(userId);
    const trades = db.prepare('SELECT * FROM trading_journal WHERE user_id = ? AND date = ? ORDER BY created_at DESC').all(userId, date);

    let avoidedHabits = db.prepare('SELECT * FROM avoided_habits WHERE user_id = ? AND date = ?').all(userId, date);
    if (avoidedHabits.length === 0) {
        const insertAvoided = db.prepare('INSERT INTO avoided_habits (id, user_id, date, habit_name) VALUES (?, ?, ?, ?)');
        DEFAULT_AVOID_LIST.forEach(habit => {
            insertAvoided.run(uuidv4(), userId, date, habit.name);
        });
        avoidedHabits = db.prepare('SELECT * FROM avoided_habits WHERE user_id = ? AND date = ?').all(userId, date);
    }

    res.json({
        dailyLog,
        completedTasks,
        avoidedHabits,
        customHabits,
        trades,
        defaultAvoidList: DEFAULT_AVOID_LIST
    });
});

// Update mood
router.post('/mood', auth, (req, res) => {
    const { date, mood, energy } = req.body;
    const userId = req.user.id;

    const existing = db.prepare('SELECT id FROM daily_logs WHERE user_id = ? AND date = ?').get(userId, date);
    
    if (existing) {
        if (mood) db.prepare('UPDATE daily_logs SET mood = ? WHERE id = ?').run(mood, existing.id);
        if (energy) db.prepare('UPDATE daily_logs SET energy = ? WHERE id = ?').run(energy, existing.id);
    } else {
        db.prepare('INSERT INTO daily_logs (id, user_id, date, mood, energy) VALUES (?, ?, ?, ?, ?)')
            .run(uuidv4(), userId, date, mood || 0, energy || 0);
    }

    res.json({ success: true });
});

// Update journal
router.post('/journal', auth, (req, res) => {
    const { date, journal } = req.body;
    const userId = req.user.id;

    const existing = db.prepare('SELECT id FROM daily_logs WHERE user_id = ? AND date = ?').get(userId, date);
    
    if (existing) {
        db.prepare('UPDATE daily_logs SET journal = ? WHERE id = ?').run(journal, existing.id);
    } else {
        db.prepare('INSERT INTO daily_logs (id, user_id, date, journal) VALUES (?, ?, ?, ?)')
            .run(uuidv4(), userId, date, journal);
    }

    res.json({ success: true });
});

// Toggle task completion
router.post('/complete-task', auth, (req, res) => {
    const { date, taskId, completed, notes } = req.body;
    const userId = req.user.id;

    const existing = db.prepare('SELECT id FROM completed_tasks WHERE user_id = ? AND date = ? AND task_id = ?')
        .get(userId, date, taskId);

    if (existing) {
        db.prepare('UPDATE completed_tasks SET completed = ?, notes = ? WHERE id = ?')
            .run(completed ? 1 : 0, notes || '', existing.id);
    } else {
        db.prepare('INSERT INTO completed_tasks (id, user_id, date, task_id, completed, notes) VALUES (?, ?, ?, ?, ?, ?)')
            .run(uuidv4(), userId, date, taskId, completed ? 1 : 0, notes || '');
    }

    res.json({ success: true });
});

// Toggle avoid habit
router.post('/avoid-habit', auth, (req, res) => {
    const { date, habitName, avoided, urgeStrength } = req.body;
    const userId = req.user.id;

    const existing = db.prepare('SELECT id FROM avoided_habits WHERE user_id = ? AND date = ? AND habit_name = ?')
        .get(userId, date, habitName);

    if (existing) {
        db.prepare('UPDATE avoided_habits SET avoided = ?, urge_strength = ? WHERE id = ?')
            .run(avoided ? 1 : 0, urgeStrength ?? 0, existing.id);
    } else {
        db.prepare('INSERT INTO avoided_habits (id, user_id, date, habit_name, avoided, urge_strength) VALUES (?, ?, ?, ?, ?, ?)')
            .run(uuidv4(), userId, date, habitName, avoided ? 1 : 0, urgeStrength || 0);
    }

    res.json({ success: true });
});

// Add custom habit
router.post('/custom-habit', auth, (req, res) => {
    const { name, icon } = req.body;
    const id = uuidv4();
    db.prepare('INSERT INTO custom_habits (id, user_id, name, icon) VALUES (?, ?, ?, ?)')
        .run(id, req.user.id, name, icon || '✓');
    res.status(201).json({ id, name, icon });
});

// Delete custom habit
router.delete('/custom-habit/:id', auth, (req, res) => {
    db.prepare('DELETE FROM custom_habits WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
});

// Add trade
router.post('/trading', auth, (req, res) => {
    const { date, pair, direction, entryPrice, exitPrice, profitLoss, notes, emotion, setup } = req.body;
    const id = uuidv4();
    
    db.prepare(`
        INSERT INTO trading_journal (id, user_id, date, pair, direction, entry_price, exit_price, profit_loss, notes, emotion, setup)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.user.id, date, pair, direction, entryPrice || null, exitPrice || null, profitLoss || null, notes || '', emotion || '', setup || '');

    res.status(201).json({ id });
});

// Delete trade
router.delete('/trading/:id', auth, (req, res) => {
    db.prepare('DELETE FROM trading_journal WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
});

// Get stats
router.get('/stats', auth, (req, res) => {
    const userId = req.user.id;

    const totalDays = db.prepare('SELECT COUNT(DISTINCT date) as count FROM completed_tasks WHERE user_id = ?').get(userId).count || 0;
    
    const today = new Date().toISOString().split('T')[0];
    const todayCompleted = db.prepare('SELECT COUNT(*) as count FROM completed_tasks WHERE user_id = ? AND date = ? AND completed = 1').get(userId, today).count || 0;
    const todayTotal = db.prepare('SELECT COUNT(*) as count FROM completed_tasks WHERE user_id = ? AND date = ?').get(userId, today).count || 0;
    
    let streak = 0;
    let checkDate = new Date();
    
    for (let i = 0; i < 365; i++) {
        const dateStr = checkDate.toISOString().split('T')[0];
        const dayCompleted = db.prepare('SELECT COUNT(*) as count FROM completed_tasks WHERE user_id = ? AND date = ? AND completed = 1').get(userId, dateStr).count || 0;
        const dayTotal = db.prepare('SELECT COUNT(*) as count FROM completed_tasks WHERE user_id = ? AND date = ?').get(userId, dateStr).count || 0;
        
        if (i === 0 && dayTotal === 0) {
            checkDate.setDate(checkDate.getDate() - 1);
            continue;
        }
        
        if (dayTotal > 0 && dayCompleted >= Math.ceil(dayTotal * 0.7)) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else {
            break;
        }
    }

    const moodAvg = db.prepare('SELECT AVG(mood) as avg FROM daily_logs WHERE user_id = ? AND mood > 0').get(userId).avg || 0;
    const energyAvg = db.prepare('SELECT AVG(energy) as avg FROM daily_logs WHERE user_id = ? AND energy > 0').get(userId).avg || 0;

    const tradingStats = db.prepare(`
        SELECT 
            COUNT(*) as totalTrades,
            SUM(CASE WHEN profit_loss > 0 THEN 1 ELSE 0 END) as winningTrades,
            SUM(CASE WHEN profit_loss < 0 THEN 1 ELSE 0 END) as losingTrades,
            COALESCE(SUM(profit_loss), 0) as totalPnL,
            COALESCE(AVG(profit_loss), 0) as avgPnL
        FROM trading_journal WHERE user_id = ?
    `).get(userId);

    const avoidStats = db.prepare(`
        SELECT 
            COUNT(*) as totalDays,
            SUM(CASE WHEN avoided = 1 THEN 1 ELSE 0 END) as totalAvoided
        FROM avoided_habits WHERE user_id = ?
    `).get(userId);

    // Build heatmap data for the last 84 days
    const heatmap = {};
    const allDays = db.prepare(`
        SELECT date, 
               COUNT(*) as total, 
               SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
        FROM completed_tasks WHERE user_id = ? AND date >= date('now', '-84 days')
        GROUP BY date
    `).all(userId);
    allDays.forEach(row => {
        if (row.total > 0) {
            heatmap[row.date] = Math.round((row.done / row.total) * 100);
        }
    });

    res.json({
        totalDays,
        currentStreak: streak,
        todayCompletion: todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0,
        moodAverage: Math.round(moodAvg * 10) / 10,
        energyAverage: Math.round(energyAvg * 10) / 10,
        trading: tradingStats,
        avoidance: avoidStats,
        heatmap
    });
});

module.exports = router;
