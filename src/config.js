// Common API configuration. Prefer Vite env var `VITE_API_URL` when set.
const config = {
  development: {
    API_URL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  },
  production: {
    API_URL: import.meta.env.VITE_API_URL || 'https://your-api-domain.z.com',
  }
};

const environment = import.meta.env.MODE || 'development';
export const API_CONFIG = config[environment];