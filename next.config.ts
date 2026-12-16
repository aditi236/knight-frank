import type { NextConfig } from 'next';

const config: NextConfig = { devIndicators: false, turbopack: { root: __dirname },
  // The memorandum used to be a page. It is now a download on the property page.
  redirects: async () => [{ source: '/property/:id/memorandum', destination: '/property/:id', permanent: false }],
};
export default config;
