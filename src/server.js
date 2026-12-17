'use strict';

const { createRepository } = require('./db/repository');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI = process.env.MONGODB_URI || '';

async function start() {
  const repository = await createRepository(MONGODB_URI);
  const { server } = createApp(repository);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fast & Affordable Recipe Platform listening on port ${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await repository.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
