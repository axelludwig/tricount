import 'dotenv/config';
import path from 'node:path';

export const config = {
  port: Number(process.env.PORT) || 3000,
  dataDir: path.resolve(process.env.DATA_DIR || './data'),
  iaapy: {
    url: (process.env.IAAPY_URL || 'http://127.0.0.1:5000').replace(/\/$/, ''),
    apiKey: process.env.IAAPY_API_KEY || '',
  },
};
