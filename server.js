
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));
app.use('/uploads', express.static('uploads'));

// Create uploads directory
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Database setup
const db = new sqlite3.Database('job_portal.db');

// Initialize database tables
db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT DEFAULT 'candidate',
        phone TEXT,
        location TEXT,
        experience_years INTEGER,
        notice_period TEXT,
        current_salary TEXT,
        noc_status TEXT,
        cv_path TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Jobs table
    db.run(`CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        company TEXT NOT NULL,
        location TEXT NOT NULL,
        salary_min INTEGER,
        salary_max INTEGER,
        description TEXT NOT NULL,
        requirements TEXT,
        category TEXT,
        experience_level TEXT,
        employment_type TEXT,
        posted_by INTEGER,
        status TEXT DEFAULT 'active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (posted_by) REFERENCES users (id)
    )`);

    // Applications table
    db.run(`CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id INTEGER NOT NULL,
        candidate_id INTEGER NOT NULL,
        status TEXT DEFAULT 'pending',
        cover_letter TEXT,
        interview_scheduled DATETIME,
        ai_score INTEGER,
        integrity_score INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (job_id) REFERENCES jobs (id),
        FOREIGN KEY (candidate_id) REFERENCES users (id)
    )`);

    // Companies table
    db.run(`CREATE TABLE IF NOT EXISTS companies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        website TEXT,
        logo_path TEXT,
        location TEXT,
        size TEXT,
        industry TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Insert sample data
    db.run(`INSERT OR IGNORE INTO users (email, password, name, role) VALUES 
        ('admin@qatarjobs.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Admin User', 'admin')`);

    // Insert sample jobs
    const sampleJobs = [
        ['Frontend Developer', 'Tech Solutions Qatar', 'Doha, Qatar', 8000, 15000, 'We are looking for a skilled Frontend Developer...', 'React, JavaScript, CSS', 'frontend', 'mid', 'full-time'],
        ['Backend Developer', 'Digital Innovations', 'Doha, Qatar', 10000, 18000, 'Join our backend team...', 'Node.js, Python, MongoDB', 'backend', 'senior', 'full-time'],
        ['DevOps Engineer', 'Cloud Systems Qatar', 'Doha, Qatar', 12000, 20000, 'DevOps engineer needed...', 'AWS, Docker, Kubernetes', 'devops', 'senior', 'full-time'],
        ['Data Scientist', 'Analytics Pro', 'Doha, Qatar', 15000, 25000, 'Data scientist position...', 'Python, ML, Statistics', 'data', 'senior', 'full-time'],
        ['Mobile Developer', 'App Creators Qatar', 'Doha, Qatar', 9000, 16000, 'Mobile app developer...', 'React Native, Flutter', 'mobile', 'mid', 'full-time']
    ];

    const insertJob = db.prepare(`INSERT OR IGNORE INTO jobs 
        (title, company, location, salary_min, salary_max, description, requirements, category, experience_level, employment_type, posted_by) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`);

    sampleJobs.forEach(job => {
        insertJob.run(job);
    });
    insertJob.finalize();
});

// File upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage: storage });

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.sendStatus(401);
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// Admin middleware
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
};

// Routes

// Authentication routes
app.post('/api/register', async (req, res) => {
    try {
        const { email, password, name, role = 'candidate' } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run('INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)',
            [email, hashedPassword, name, role], function(err) {
            if (err) {
                return res.status(400).json({ error: 'Email already exists' });
            }

            const token = jwt.sign({ id: this.lastID, email, role }, JWT_SECRET);
            res.json({ token, user: { id: this.lastID, email, name, role } });
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
            if (err || !user) {
                return res.status(400).json({ error: 'Invalid credentials' });
            }

            const validPassword = await bcrypt.compare(password, user.password);
            if (!validPassword) {
                return res.status(400).json({ error: 'Invalid credentials' });
            }

            const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
            res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Job routes
app.get('/api/jobs', (req, res) => {
    const { search, category, location, salary_min, salary_max } = req.query;
    let query = 'SELECT * FROM jobs WHERE status = "active"';
    let params = [];

    if (search) {
        query += ' AND (title LIKE ? OR description LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
    }

    if (category) {
        query += ' AND category = ?';
        params.push(category);
    }

    if (location) {
        query += ' AND location LIKE ?';
        params.push(`%${location}%`);
    }

    query += ' ORDER BY created_at DESC';

    db.all(query, params, (err, jobs) => {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }
        res.json(jobs);
    });
});

app.get('/api/jobs/:id', (req, res) => {
    db.get('SELECT * FROM jobs WHERE id = ?', [req.params.id], (err, job) => {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        res.json(job);
    });
});

app.post('/api/jobs', authenticateToken, (req, res) => {
    const { title, company, location, salary_min, salary_max, description, requirements, category, experience_level, employment_type } = req.body;

    db.run(`INSERT INTO jobs (title, company, location, salary_min, salary_max, description, requirements, category, experience_level, employment_type, posted_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [title, company, location, salary_min, salary_max, description, requirements, category, experience_level, employment_type, req.user.id],
        function(err) {
            if (err) {
                return res.status(500).json({ error: 'Server error' });
            }
            res.json({ id: this.lastID, message: 'Job created successfully' });
        });
});

// Application routes
app.post('/api/applications', authenticateToken, (req, res) => {
    const { job_id, cover_letter } = req.body;

    db.run('INSERT INTO applications (job_id, candidate_id, cover_letter) VALUES (?, ?, ?)',
        [job_id, req.user.id, cover_letter], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }
        res.json({ id: this.lastID, message: 'Application submitted successfully' });
    });
});

app.get('/api/applications', authenticateToken, (req, res) => {
    let query, params;

    if (req.user.role === 'admin') {
        query = `SELECT a.*, j.title as job_title, j.company, u.name as candidate_name, u.email as candidate_email 
                FROM applications a 
                JOIN jobs j ON a.job_id = j.id 
                JOIN users u ON a.candidate_id = u.id 
                ORDER BY a.created_at DESC`;
        params = [];
    } else {
        query = `SELECT a.*, j.title as job_title, j.company 
                FROM applications a 
                JOIN jobs j ON a.job_id = j.id 
                WHERE a.candidate_id = ? 
                ORDER BY a.created_at DESC`;
        params = [req.user.id];
    }

    db.all(query, params, (err, applications) => {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }
        res.json(applications);
    });
});

// Admin routes
app.get('/api/admin/dashboard', authenticateToken, requireAdmin, (req, res) => {
    const stats = {};

    // Get active jobs count
    db.get('SELECT COUNT(*) as count FROM jobs WHERE status = "active"', (err, result) => {
        stats.activeJobs = result.count;

        // Get total applications count
        db.get('SELECT COUNT(*) as count FROM applications', (err, result) => {
            stats.totalApplications = result.count;

            // Get scheduled interviews count
            db.get('SELECT COUNT(*) as count FROM applications WHERE interview_scheduled IS NOT NULL', (err, result) => {
                stats.scheduledInterviews = result.count;

                // Get hires this month
                db.get(`SELECT COUNT(*) as count FROM applications 
                       WHERE status = 'hired' AND created_at >= date('now', 'start of month')`, (err, result) => {
                    stats.hiresThisMonth = result.count;

                    // Get recent applications
                    db.all(`SELECT a.*, j.title as job_title, u.name as candidate_name 
                           FROM applications a 
                           JOIN jobs j ON a.job_id = j.id 
                           JOIN users u ON a.candidate_id = u.id 
                           ORDER BY a.created_at DESC LIMIT 5`, (err, applications) => {
                        stats.recentApplications = applications;
                        res.json(stats);
                    });
                });
            });
        });
    });
});

app.get('/api/admin/jobs', authenticateToken, requireAdmin, (req, res) => {
    db.all('SELECT * FROM jobs ORDER BY created_at DESC', (err, jobs) => {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }
        res.json(jobs);
    });
});

app.put('/api/admin/jobs/:id', authenticateToken, requireAdmin, (req, res) => {
    const { title, company, location, salary_min, salary_max, description, requirements, category, experience_level, employment_type, status } = req.body;

    db.run(`UPDATE jobs SET title = ?, company = ?, location = ?, salary_min = ?, salary_max = ?, 
            description = ?, requirements = ?, category = ?, experience_level = ?, employment_type = ?, status = ? 
            WHERE id = ?`,
        [title, company, location, salary_min, salary_max, description, requirements, category, experience_level, employment_type, status, req.params.id],
        function(err) {
            if (err) {
                return res.status(500).json({ error: 'Server error' });
            }
            res.json({ message: 'Job updated successfully' });
        });
});

app.delete('/api/admin/jobs/:id', authenticateToken, requireAdmin, (req, res) => {
    db.run('DELETE FROM jobs WHERE id = ?', [req.params.id], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }
        res.json({ message: 'Job deleted successfully' });
    });
});

// CV upload route
app.post('/api/upload-cv', authenticateToken, upload.single('cv'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    const cvPath = req.file.path;

    // Update user's CV path in database
    db.run('UPDATE users SET cv_path = ? WHERE id = ?', [cvPath, req.user.id], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Server error' });
        }

        // Simulate CV parsing (in real app, use AI service)
        const mockCvData = {
            experience_years: Math.floor(Math.random() * 10) + 1,
            location: 'Doha, Qatar',
            notice_period: '30 days',
            current_salary: '12000 QAR',
            noc_status: 'Available'
        };

        // Update user profile with extracted data
        db.run(`UPDATE users SET experience_years = ?, location = ?, notice_period = ?, 
                current_salary = ?, noc_status = ? WHERE id = ?`,
            [mockCvData.experience_years, mockCvData.location, mockCvData.notice_period, 
             mockCvData.current_salary, mockCvData.noc_status, req.user.id], function(err) {
            if (err) {
                return res.status(500).json({ error: 'Server error' });
            }

            res.json({ 
                message: 'CV uploaded and processed successfully',
                cvPath: cvPath,
                extractedData: mockCvData
            });
        });
    });
});

// Bulk job upload route
app.post('/api/admin/bulk-upload', authenticateToken, requireAdmin, upload.single('jobsFile'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    // In a real app, parse CSV/Excel file and insert jobs
    // For demo, we'll simulate successful bulk upload
    res.json({ 
        message: 'Bulk upload completed successfully',
        jobsCreated: 25,
        errors: []
    });
});

// Serve frontend files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'admin.html'));
});

app.get('/jobs', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'jobs.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 Job Portal Server running on port ${PORT}`);
    console.log(`📊 Admin Dashboard: http://localhost:${PORT}/admin`);
    console.log(`🌐 Public Site: http://localhost:${PORT}`);
});

module.exports = app;
