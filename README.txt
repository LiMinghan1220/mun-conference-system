
@'
## 部署与运行说明

### 系统要求
- Node.js >= 18
- 操作系统: Windows / Linux / macOS

### 快速部署

1. 解压 `mun-conference-system.zip`
2. 双击运行 `deploy.bat`（或执行 `cd backend && npm install && cd ../frontend && npm install && npx vite build && cd ../backend && node src/seed.js`）
3. 双击运行 `start-server.bat`（或执行 `cd backend && node src/server.js`）
4. 访问 http://localhost:3000

### 默认管理员
- 用户名: admin
- 密码: admin123
- 首次登录后请立即修改密码

### 数据库
- 引擎: SQLite 3 (better-sqlite3)
- 模式: WAL (Write-Ahead Logging)
- 文件位置: backend/data/mun.db
- 包含 15 张业务表 + 完整外键约束 + CHECK 约束

### 文件存储
- 上传目录: backend/uploads/
- 文件按分类存储，文件名使用 UUID 避免冲突

### 生产环境建议
- 使用反向代理 (Nginx/Caddy) 处理 HTTPS 和静态文件
- 设置环境变量:
  - PORT: 服务端口 (默认 3000)
  - JWT_SECRET: JWT 签名密钥 (生产环境务必修改)
  - NODE_ENV=production
- 定期备份 backend/data/mun.db 和 backend/uploads/
- 使用 PM2 或 systemd 管理进程

### PM2 部署示例
```bash
npm install -g pm2
cd backend
pm2 start src/server.js --name mun-system
pm2 save
pm2 startup
```

### 目录结构
```
mun-conference-system/
├── backend/
│   ├── src/
│   │   ├── config/      数据库配置与常量
│   │   ├── middleware/  认证、上传中间件
│   │   ├── models/      (预留)
│   │   ├── routes/      API 路由 (10个模块)
│   │   ├── services/    审计日志服务
│   │   └── seed.js      数据库初始化
│   ├── data/            数据库文件
│   └── uploads/         上传文件
├── frontend/
│   ├── src/
│   │   ├── components/  通用组件 (Layout, DataTable, Modal)
│   │   ├── pages/       页面 (16个)
│   │   ├── context/     AuthContext
│   │   └── services/    API 封装
│   └── dist/            构建产物
├── deploy.bat           部署安装脚本
├── start-server.bat     启动脚本
└── package.bat          打包脚本
```
'@ | Out-File -FilePath "C:\mun-conference-system\README.txt" -Encoding UTF8
