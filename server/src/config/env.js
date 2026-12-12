// Reads environment variables once, validates them, and exports a typed config object.
// Every other file imports `env` from here instead of touching process.env directly,
// so a missing variable fails loudly at startup rather than deep inside a request.

const required = ['MONGO_URI', 'JWT_SECRET'];

const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  console.error(
    'Copy server/.env.example to server/.env.development (local) or set them on your host (production).'
  );
  process.exit(1);
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Comma-separated list of frontend origins allowed to call the API.
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim()),
};

export const isProduction = env.nodeEnv === 'production';
