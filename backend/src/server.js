require('dotenv').config();
const http = require('http');
const app = require('./app');
const { connectDB } = require('./config/db');
const { initSocket } = require('./config/socket');

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  await connectDB();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(PORT, () => {
    console.log(`[Server] Vintod API + Socket.io escuchando en el puerto ${PORT}`);
    console.log(`[Server] URL base: http://localhost:${PORT}/api/products`);
  });
};

startServer();
