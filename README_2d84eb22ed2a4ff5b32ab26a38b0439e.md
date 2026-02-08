# Qatar Jobs Portal - Full Stack

A complete job portal application with AI-powered features, built with Node.js, Express, and SQLite.

## Features

### For Job Seekers
- 🔍 Advanced job search with filters
- 📄 CV upload with AI processing
- 📱 Mobile-responsive design
- 🎥 Video interview scheduling
- 📊 Application tracking

### For Employers/Admins
- 📊 Comprehensive admin dashboard
- 📝 Job posting management
- 📤 Bulk job upload (CSV/Excel)
- 👥 Candidate management
- 📈 Analytics and reporting
- 🛡️ Anti-fraud detection

### Technical Features
- 🔐 JWT authentication
- 🗄️ SQLite database
- 📁 File upload handling
- 🌐 RESTful API
- 🎨 Modern responsive UI
- 🚀 Production-ready

## Quick Start

### Local Development

1. **Clone and Install**
   ```bash
   git clone <your-repo>
   cd qatar-jobs-portal
   npm install
   ```

2. **Environment Setup**
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```

4. **Access Application**
   - Frontend: http://localhost:3000
   - Admin: http://localhost:3000/admin
   - API: http://localhost:3000/api

### Default Admin Account
- Email: admin@qatarjobs.com
- Password: admin123

## Free Deployment Options

### 1. Railway (Recommended)
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

### 2. Render
1. Connect your GitHub repo to Render
2. Use the render.yaml configuration
3. Deploy automatically

### 3. Vercel (Serverless)
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel --prod
```

### 4. Docker Deployment
```bash
# Build and run with Docker
docker-compose up -d
```

## API Endpoints

### Authentication
- POST `/api/register` - User registration
- POST `/api/login` - User login

### Jobs
- GET `/api/jobs` - List all jobs
- GET `/api/jobs/:id` - Get job details
- POST `/api/jobs` - Create job (auth required)

### Applications
- POST `/api/applications` - Submit application
- GET `/api/applications` - Get user applications

### Admin
- GET `/api/admin/dashboard` - Dashboard stats
- GET `/api/admin/jobs` - Manage jobs
- POST `/api/admin/bulk-upload` - Bulk upload jobs

### File Upload
- POST `/api/upload-cv` - Upload CV

## Database Schema

### Users Table
- id, email, password, name, role
- phone, location, experience_years
- notice_period, current_salary, noc_status
- cv_path, created_at

### Jobs Table
- id, title, company, location
- salary_min, salary_max, description
- requirements, category, experience_level
- employment_type, posted_by, status, created_at

### Applications Table
- id, job_id, candidate_id, status
- cover_letter, interview_scheduled
- ai_score, integrity_score, created_at

## Environment Variables

```env
NODE_ENV=production
PORT=3000
JWT_SECRET=your-secret-key
DATABASE_URL=./job_portal.db
```

## Production Considerations

### Security
- Change JWT_SECRET in production
- Use HTTPS in production
- Implement rate limiting
- Add input validation
- Use helmet for security headers

### Performance
- Enable gzip compression
- Use CDN for static assets
- Implement caching
- Optimize database queries
- Monitor performance

### Scaling
- Use PostgreSQL for production
- Implement Redis for sessions
- Add load balancing
- Use cloud storage for files
- Implement monitoring

## Contributing

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Create Pull Request

## License

MIT License - see LICENSE file for details

## Support

For support, email support@qatarjobs.com or create an issue.
