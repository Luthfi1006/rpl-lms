import app from './app.js';
import { ENV } from './config/env.js';
import prisma from './config/prisma.js';

// Ekspor aplikasi Express untuk runtime serverless (Vercel).
// @vercel/node membungkus default export Express menjadi handler Lambda.
export default app;

async function startServer() {
  try {
    // Verifikasi koneksi database
    await prisma.$connect();
    console.log('✅ Terhubung ke database PostgreSQL.');

    app.listen(ENV.PORT, () => {
      console.log(`🚀 Server berjalan di http://localhost:${ENV.PORT}`);
      console.log(`📡 Health Check: http://localhost:${ENV.PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Gagal memulai server:', error);
    process.exit(1);
  }
}

// Server persisten (listen) hanya dijalankan di luar Vercel serverless —
// pada Lambda, koneksi ditangani oleh runtime @vercel/node.
if (!process.env.VERCEL) {
  startServer();
}