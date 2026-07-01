# BBT Search

一个基于《生活大爆炸》语料的双语台词搜剧项目。

当前版本已经实现：

- 英文 / 中文 / 关键词 / 整句台词搜索
- 搜索结果三列卡片展示
- 点击卡片后弹出视频播放器
- 按台词时间点精准跳转播放
- 双语台词展示
- 复制素材链接分享
- 下载带字幕截图

## 技术栈

- Next.js 15
- React 19
- Tailwind CSS
- Supabase Postgres
- Cloudflare R2
- FFmpeg

## 当前架构

- Supabase：只存结构化数据
- Cloudflare R2：存整集 MP4 和缩略图
- 前端播放策略：整集 MP4 + `currentTime` 精准跳转
- 搜索策略：基于已导入台词做本地相关度排序

## 当前语料范围

当前仓库默认按以下语料范围开发和验证：

- `S01E01`
- `S01E02`

注意：

- `data/` 原始素材目录不包含在此仓库发布版本中
- 视频、缩略图和结构化数据已经放在线上存储与数据库中

## 本地启动

先安装依赖：

```bash
pnpm install
```

启动开发环境：

```bash
pnpm dev
```

生产构建：

```bash
pnpm build
pnpm start
```

## 环境变量

复制 `.env.local.example` 为 `.env.local`，并填入以下配置：

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_BASE_URL=
```

说明：

- 前端查询需要 `NEXT_PUBLIC_SUPABASE_URL` 和 `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- 字幕入库脚本需要 `SUPABASE_SERVICE_ROLE_KEY`
- 视频和缩略图上传需要 R2 相关配置

## 常用脚本

```bash
pnpm dev
pnpm build
pnpm start
pnpm typecheck
pnpm process-subtitles
pnpm generate-thumbnails
pnpm upload-r2
```

## 数据与脚本说明

### `scripts/process-subtitles.ts`

- 解析中英字幕
- 对齐时间轴
- 生成 JSON
- 导入 Supabase

### `scripts/upload-r2.ts`

- 上传整集 MP4 到 R2
- 回写 `episodes.video_object_key`

### `scripts/generate-thumbnails.ts`

- 根据台词时间点抽帧
- 上传缩略图到 R2

## 部署说明

部署时需要保证：

1. Supabase 表结构已初始化
2. R2 中已存在视频和缩略图
3. 线上环境变量完整

推荐部署平台：

- Vercel

## 仓库说明

这个仓库保留：

- 前端代码
- 数据处理脚本
- Supabase 表结构
- 项目开发文档

这个仓库不保留：

- 原始视频素材
- 原始字幕文件
- 本地处理后的 `data/`
- 私密环境变量

## 项目文档

完整开发说明见：

- [生活大爆炸开发文档.md](./生活大爆炸开发文档.md)
