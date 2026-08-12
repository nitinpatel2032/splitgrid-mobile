module.exports = ({ config }) => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL || '';
  const allowLocalHttp = /^http:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(apiUrl);

  return {
    ...config,
    plugins: (config.plugins || []).map((plugin) => {
      if (!Array.isArray(plugin) || plugin[0] !== 'expo-build-properties') return plugin;
      return [plugin[0], {
        ...plugin[1],
        android: {
          ...(plugin[1]?.android || {}),
          usesCleartextTraffic: allowLocalHttp,
        },
      }];
    }),
  };
};
