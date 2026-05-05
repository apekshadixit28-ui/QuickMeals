/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',  // YouTube thumbnails
      },
      {
        protocol: 'https',
        hostname: '*.cdninstagram.com',  // Instagram thumbnails
      },
    ],
  },
};

export default nextConfig;
