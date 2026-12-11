module.exports = {
  apps: [
    {
      name: 'madewith-threejs',
      script: './server.mjs',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: Number(process.env.APP_PORT || process.env.PORT || 3010),
      },
    },
  ],
}
