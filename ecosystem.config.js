module.exports = {
  apps: [
    {
      name: 'hearai-api',
      script: 'dist/main.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
      },
      // 日志交给 pm2 管理(目录已被 rsync --delete 排除保护)
      out_file: 'logs/out.log',
      error_file: 'logs/error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
