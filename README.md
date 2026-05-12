# MUN Conference System

模拟联合国报名与会务管理系统。面向代表报名、学术测试、国家分配、文件管理、面试安排的全流程管理平台。

## 系统要求

- Node.js >= 18
- Linux / macOS / Windows

## 快速部署

```bash
# 解压并进入
tar -xzf mun-conference-system.tar.gz -C /opt/mun-system
cd /opt/mun-system

# 一键部署（自动安装 Node.js + 依赖 + 启动）
chmod +x deploy.sh && ./deploy.sh
```

访问 `http://localhost:3000`，默认管理员：`admin` / `admin123`

## Docker 部署

```bash
chmod +x docker-deploy.sh && ./docker-deploy.sh
```

## 角色与权限

| 角色 | 权限 |
|------|------|
| **admin** | 全部功能：用户管理、会议管理、审核报名、分配国家、主页编辑 |
| **secretariat** | 会议管理、审核报名、分配面试官、数据统计 |
| **chair** | 审核本委员会报名、分配席位、评分学测、面试代表 |
| **delegate** | 报名参会、选择志愿委员会、作答学术测试、查看面试官、下载文件 |

## 技术栈

| 层 | 技术 |
|----|------|
| 后端 | Node.js + Express |
| 数据库 | SQLite (better-sqlite3, WAL 模式) |
| 认证 | JWT + bcryptjs |
| 前端 | React 19 + TypeScript + Vite 8 + Tailwind CSS 4 |
| 部署 | systemd / Docker + 1Panel / Nginx |

## 目录结构

```
mun-system/
├── src/                    # 后端源码
│   ├── server.js           # 入口（自动 seed + JWT 生成）
│   ├── seed.js             # 数据库初始化
│   ├── config/             # 数据库、常量
│   ├── middleware/          # 认证、上传
│   ├── routes/             # 12 个 API 模块
│   └── services/           # 审计日志
├── public/                 # 前端构建产物
├── client/                 # 前端源码（可选）
│   └── src/
│       ├── pages/          # 16 个页面
│       ├── components/     # Layout、Modal、DataTable、StatCard
│       ├── context/        # AuthContext
│       └── services/       # API 封装
├── data/                   # SQLite 数据库（运行时）
├── uploads/                # 文件存储
├── deploy.sh               # 裸机一键部署
├── docker-deploy.sh        # Docker 部署
├── Dockerfile              # Docker 镜像
├── docker-compose.yml
└── mun-system.service      # systemd 服务
```

## API 概览

| 模块 | 路径 | 说明 |
|------|------|------|
| 认证 | `/api/auth` | 注册、登录、个人信息 |
| 会议 | `/api/conferences` | 会议 CRUD |
| 委员会 | `/api/committees` | 委员会管理、主席、国家池 |
| 报名 | `/api/registrations` | 代表报名、审核、状态流转 |
| 测试 | `/api/tests` | 题库、学测分配、作答、评分 |
| 国家 | `/api/countries` | 国家列表、席位分配 |
| 文件 | `/api/files` | 上传、下载、删除 |
| 面试 | `/api/interviews` | 面试官分配、队列管理 |
| 通知 | `/api/notifications` | 通知中心 |
| 公告 | `/api/announcements` | 会议公告 |
| 统计 | `/api/stats` | 数据面板、CSV 导出 |
| 用户 | `/api/users` | 用户管理、角色变更 |
| 主页 | `/api/homepage` | CMS 主页编辑 |

## 环境变量

| 变量 | 默认 | 说明 |
|------|------|------|
| `PORT` | 3000 | 服务端口 |
| `JWT_SECRET` | 自动生成 | JWT 签名密钥 |
| `NODE_ENV` | development | 运行环境 |

## systemd 部署

```bash
sudo cp mun-system.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now mun-system
```

## 1Panel 部署

1. 网站 → 创建网站 → 反向代理，目标 `http://127.0.0.1:3000`
2. 开启 HTTPS → 申请 Let's Encrypt 证书
3. 主机 → 进程守护 → 创建，启动命令 `node src/server.js`，工作目录 `/opt/mun-system`

## 备份

```bash
# 数据库
cp data/mun.db backups/mun-$(date +%Y%m%d).db

# 上传文件
tar -czf backups/uploads-$(date +%Y%m%d).tar.gz uploads/
```
