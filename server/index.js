require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { dbDriver, testConnection } = require('./config/db');
const { UPLOADS_DIR, ensureUploadsDir } = require('./utils/uploadHelper');
const userRepo = require('./repositories/userRepository');
const pkgRepo = require('./repositories/packageRepository');
const authRoutes = require('./routes/auth');
const packageRoutes = require('./routes/packages');
const marketRoutes = require('./routes/market');
const referralRoutes = require('./routes/referrals');
const gamingRoutes = require('./routes/gaming');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors());
app.use(express.json({ limit: '8mb' }));
ensureUploadsDir();
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', async (_req, res) => {
  try {
    const db = await testConnection();
    res.json({ status: 'ok', service: 'vip-holdings-api', db });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/public/gaming', gamingRoutes);

// Serve built React frontend in production (Hostinger)
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

async function startServer() {
  if (dbDriver === 'mysql') {
    try {
      await userRepo.ensureMySqlSchemaAndSeeds();
      await pkgRepo.ensureMySqlStore();
      console.log('MySQL schema and store initialized.');
    } catch (err) {
      console.error('MySQL initialization warning:', err.message);
    }
  }

  app.listen(PORT, () => {
    console.log(`VIP Holdings server listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

startServer();

