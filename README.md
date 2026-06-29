# 媒介发货助手（团队版）

数据存储在飞书多维表格，团队成员实时共享，无需下载文件。

---

## 部署步骤（10分钟）

### 第1步：创建飞书应用（获取凭证）

1. 打开 [https://open.feishu.cn/app](https://open.feishu.cn/app)
2. 点击「创建企业自建应用」
3. 应用名称：**媒介发货助手**
4. 左侧「权限管理」→ 添加以下权限：
   - ✅ `bitable:app`（读取多维表格应用）
   - ✅ `bitable:app:record:read`（读取记录）
   - ✅ `bitable:app:record:write`（写入记录）
5. 左侧「版本管理与发布」→ 创建版本 → 发布应用
6. 左侧「凭证与基础信息」→ 复制 **App ID** 和 **App Secret**

### 第2步：部署到 Vercel

1. 去 [github.com](https://github.com) → 右上角 **+** → **New repository**
2. 仓库名填 `media-helper` → 点 **Create repository**
3. 在本项目目录里，把所有文件推送到这个仓库：

```bash
git init
git add .
git commit -m "init"
git remote add origin https://github.com/你的用户名/media-helper.git
git push -u origin main
```

4. 打开 [vercel.com](https://vercel.com) → 用 GitHub 登录
5. 点 **Add New Project** → 选择 `media-helper` → 点 **Import**
6. 在环境变量里添加：
   - `FEISHU_APP_ID` = 你的飞书 App ID
   - `FEISHU_APP_SECRET` = 你的飞书 App Secret
7. 点 **Deploy**

### 第3步：共享多维表格

1. 打开飞书多维表格：[https://yow5cuygtx.feishu.cn/base/A8IJbCklJa01iRsAxbRc3KW4nld](https://yow5cuygtx.feishu.cn/base/A8IJbCklJa01iRsAxbRc3KW4nld)
2. 点击右上角 **...** → **添加协作者**
3. 把团队成员加进来（可编辑权限）

### 第4步：使用

把 Vercel 部署后的网址（如 `https://media-helper-xxx.vercel.app`）发到团队群，收藏浏览器书签即可。

---

## 技术栈

- **前端**：Next.js + React（部署在 Vercel）
- **后端**：Vercel Serverless Functions（代理飞书 API）
- **数据库**：飞书多维表格（团队实时共享）

## 数据表字段

| 字段 | 类型 | 说明 |
|-----|------|------|
| 对接人 | 文本 | 内部对接人 |
| 达人昵称 | 文本 | 达人ID |
| 收件人 | 文本 | 收货人姓名 |
| 手机号 | 文本 | 收货人电话 |
| 收货地址 | 文本 | 详细地址 |
| 产品 | 文本 | 美瞳花色 |
| 度数 | 文本 | 度数 |
| 平台 | 单选 | 抖音/小红书 |
| 品牌 | 单选 | 弥生/极氧 |
| 物流单号 | 文本 | 发货后回填 |
| 发货状态 | 单选 | 未发货/已发货 |
| 添加时间 | 日期时间 | 自动记录 |
| 备注 | 文本 | 其他信息 |

---

## 本地开发

```bash
npm install
npm run dev
```

需要创建 `.env.local`：
```
FEISHU_APP_ID=你的AppID
FEISHU_APP_SECRET=你的AppSecret
```
