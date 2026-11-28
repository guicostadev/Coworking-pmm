/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Os contratos são TypeScript compilado do monorepo.
  transpilePackages: ['@coworking/contratos'],
};
export default nextConfig;
