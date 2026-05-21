/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  transpilePackages: ['@imgly/background-removal', 'onnxruntime-web', 'qrcode'],
  webpack: (config, { isServer }) => {
    if (!isServer) {
        config.resolve.fallback = {
            ...config.resolve.fallback,
            fs: false,
            module: false,
            path: false,
            crypto: false,
        };
        config.resolve.alias = {
            ...config.resolve.alias,
            'onnxruntime-node': false,
        };
    }
    // Fix import.meta.url errors by ignoring parsing for onnx bundles if needed, or by allowing auto type
    config.module.rules.push({
        test: /\.m?js$/,
        type: 'javascript/auto',
        resolve: {
          fullySpecified: false,
        },
    });
    return config;
  },
};

export default nextConfig;