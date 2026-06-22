require('dotenv').config({
  path: __dirname + '/.env',
});

console.log('MONGO URI:', process.env.MONGO_URI);

const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const connectDB = require('./database/connection');
const { sanitizeBody } = require('./middleware/sanitize');
const { ensureNlp } = require('./ai/nlpEngine');

const authRoutes = require('./routes/authRoutes');
const chatRoutes = require('./routes/chatRoutes');
const faqRoutes = require('./routes/faqRoutes');

const app = express();

const PORT = process.env.PORT || 5000;

// ======================
// DATABASE CONNECTION
// ======================

connectDB()
  .then(() => {
    console.log('[SHIELD AI] MongoDB Connected');
  })
  .catch((err) => {
    console.error(
      '[SHIELD AI] MongoDB connection failed:',
      err.message
    );
  });

// ======================
// NLP ENGINE
// ======================

ensureNlp().catch((err) =>
  console.warn(
    '[SHIELD AI] NLP warmup:',
    err.message
  )
);

// ======================
// SECURITY
// ======================

// ======================
// SECURITY
// ======================

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

// Rate limiter for API routes only
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // allow 1000 requests
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply limiter only to API routes
app.use('/api', limiter);

// ======================
// MIDDLEWARE
// ======================

app.use(express.json({ limit: '32kb' }));

app.use(sanitizeBody);

// ======================
// API ROUTES
// ======================

app.use('/api/auth', authRoutes);

app.use('/api/chat', chatRoutes);

app.use('/api/faq', faqRoutes);

// ======================
// HEALTH CHECK
// ======================

app.get('/api/health', (req, res) => {

  res.json({

    success: true,

    service: 'SHIELD AI',

    status: 'online',

  });

});

// ======================
// FRONTEND
// ======================

const frontendPath = path.join(
  __dirname,
  '..',
  'frontend'
);

app.use(express.static(frontendPath));

app.get('*', (req, res, next) => {

  if (req.path.startsWith('/api')) {
    return next();
  }

  const file =
    req.path.endsWith('.html') ||
    req.path === '/'
      ? req.path
      : '/dashboard.html';

  const target =
    file === '/'
      ? 'index.html'
      : file.replace(/^\//, '');

  res.sendFile(
    path.join(frontendPath, target),
    (err) => {

      if (err) {

        res.sendFile(
          path.join(
            frontendPath,
            'index.html'
          )
        );

      }

    }
  );

});

// ======================
// ERROR HANDLER
// ======================

app.use((err, req, res, next) => {

  console.error(err);

  res.status(500).json({

    success: false,

    message: 'Internal server error',

  });

});

// ======================
// START SERVER
// ======================

app.listen(PORT, () => {

  console.log(
    `[SHIELD AI] Server running at http://localhost:${PORT}`
  );

});