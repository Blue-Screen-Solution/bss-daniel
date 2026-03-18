module.exports = {
  apps: [
    {
      name: 'daniel-form',
      script: 'npm',
      args: 'start',
      cwd: '/home/bssuser01/bss-daniel/client',
      env: {
        NODE_ENV: 'production',
        PORT: 5174,
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_file: './logs/pm2-combined.log',
      time: true,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
    },
  ],
};
