require('dotenv').config();

const express = require('express');
const webhookRoutes = require('./routes/webhook');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/webhook', webhookRoutes);

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
