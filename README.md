# 🐦 观鸟志 Birding · 深圳与香港观鸟指南

一个面向华南都市观鸟者的开源 Web 应用：**观鸟百科全书 + 观鸟地图 + AI 识鸟 + 观鸟记录**。

完全静态部署在 GitHub Pages，无需后端服务器。AI 识鸟支持两种模式：

- **云端高精度模式**（推荐）—— 接入 GPT-4o / 通义千问 Qwen-VL / 智谱 GLM-4V / Gemini 等视觉大模型，能认出具体鸟种并给出识别依据
- **本地离线模式** —— 浏览器内运行 TensorFlow.js MobileNetV2，零 Key、照片不出设备

---

## ✨ 功能

### 1. 观鸟百科全书
- 收录 **深圳与中国香港** 地区有代表性的 **220 个鸟种**
- 每个鸟种包含：中文名 / 拉丁学名 / 英文名 / 科属 / IUCN 保护等级 / 体长翼展体重 / 简介 / 识别特征 / 栖息环境 / 食性 / 鸣声 / 观察建议
- **深圳与香港分别标注出现类型**（留鸟 / 冬候鸟 / 夏候鸟 / 过境鸟 / 罕见）
- **12 个月出现月份热力图**，直观展示何时能见到
- 支持按中文名、学名、英文名、科类、标签、季节状态全文筛选
- 详情页还会列出「哪些观鸟点能看到这只鸟」

### 2. 观鸟地图
- 基于 **Leaflet + OpenStreetMap 瓦片**，覆盖深圳与香港全域
- **28 个精选观鸟点**，含米埔、深圳湾红树林、大鹏半岛、梧桐山、西贡、大帽山、大澳等
- 交互式标记（标记内数字 = 推荐指数 1–5），点击展开详情面板：
  - 观鸟点介绍、最佳时段、栖息地类型、交通方式、设施
  - **按科属分组的可能出现鸟种清单**，每个鸟种带缩略图并可跳转图鉴
  - 注意事项与保护提示
- **月份滑块**：按月份筛选当季最值得去的地方
- **区域切换**：全部 / 深圳 / 香港
- **一键定位**到你的当前位置（浏览器地理定位）

### 3. AI 鸟种识别（云端大模型 + 本地模型双引擎）
- **云端高精度模式**：填入任意一家视觉大模型的 API Key 即可启用
  - 支持 OpenAI 兼容协议（`gpt-4o` / `gpt-4o-mini` / **通义千问 Qwen-VL** / **智谱 GLM-4V** / **Moonshot Kimi** / 任意自建服务）与 **Google Gemini** 原生协议
  - 提示词中注入 220 种华南鸟种名录，模型优先使用图鉴内的标准中文名与学名
  - 输出 **具体鸟种 + 置信度 + 识别依据**（模型会说明观察到的喙形、羽色、体型等关键特征）
  - 结果自动与图鉴对齐；命中图鉴外物种时会明确提示，并给出图鉴内最接近的候选
  - **API Key 仅保存在浏览器 localStorage**，请求由浏览器直连服务商，不经过本站任何服务器
  - 内置「测试连接」按钮，可先验证 Key 与模型名是否可用
- **本地离线模式**：未配置 Key 时自动启用
  - **TensorFlow.js + MobileNetV2** 在浏览器内推理，照片永不离开设备
  - 双引擎融合：**模型通道**（ImageNet-1000 分类 → 映射到图鉴鸟种）+ **视觉通道**（颜色直方图 4×4×4 + 感知哈希 64bit 与图鉴插画比对）
  - 非鸟类类别会被降权剔除，避免出现「王企鹅」这类不可能结果
- 两种模式共用同一套结果界面与记录保存流程

### 4. 观鸟记录
- 确认鸟种后一键保存：照片缩略图 / 相似度 / 观鸟点 / 地点 / 日期 / 数量 / 备注
- **统计面板**：记录总数、累计鸟种数、观察个体数、到访地点数
- **图表**：每月记录分布柱状图、高频鸟种环形图、到访地点排行
- 按鸟种筛选、编辑记录、删除记录
- **导出 JSON / CSV**（Excel 可直接打开）
- 数据保存在浏览器 `localStorage`，完全本地化

---

## 🚀 快速开始

```bash
git clone https://github.com/AaronYau2000/bird.git
cd bird
npm install
npm run dev      # 开发服务器 http://localhost:5173
npm run build    # 生产构建到 dist/
npm run preview  # 本地预览生产构建
```

## 🌐 部署到 GitHub Pages

项目已内置 `.github/workflows/deploy.yml`，推送 `main` 分支即自动构建并部署。

1. 在 GitHub 新建仓库（本仓库为 `bird`）
2. 推送代码：
   ```bash
   git remote add origin https://github.com/AaronYau2000/bird.git
   git branch -M main
   git push -u origin main
   ```
3. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**
4. 等待 Actions 跑完，站点会出现在 `https://aaronyau2000.github.io/bird/`

> 项目使用 **HashRouter** 路由，因此无需任何额外的 SPA 404 重写配置。

### 让页面「打开即可用」（可选）

默认情况下访问者需要在「识别设置」里自己填 API Key。如果你希望**打开页面就能直接识别**，可以把配置内置进构建产物：

**本地开发**

```bash
cp .env.example .env.local
# 编辑 .env.local，填入 VITE_CLOUD_API_KEY
npm run dev
```

**线上部署**：在 GitHub 仓库 **Settings → Secrets and variables → Actions** 里添加：

| 类型 | 名称 | 说明 |
| --- | --- | --- |
| Secret | `VITE_CLOUD_API_KEY` | 服务商 API Key，形如智谱的 `id.secret` |
| Variable | `VITE_CLOUD_MODEL` | 可选，如 `glm-4.6v-flash`（免费） |
| Variable | `VITE_CLOUD_PROVIDER` | 可选，默认 `zhipu` |
| Variable | `VITE_CLOUD_BASE_URL` | 可选，留空用预设值 |

未配置 Secret 时构建照常成功，页面回退到「手动填写 Key」或本地模式。

> ⚠️ **务必注意**：`VITE_` 变量会被内联进前端 JS，任何访问者都能在源码里看到这个 Key。
> 请使用**免费或限额极低的模型**（推荐 `glm-4.6v-flash`），并在服务商控制台设置用量上限。
> 前端网页在原理上无法真正保密密钥。

### 一键部署

推送代码后 GitHub Actions 会自动构建部署。若要手动推送，用内置脚本，Token 只从环境变量读取：

```bash
export GITHUB_TOKEN=ghp_xxxxxxxx
npm run deploy
```

或把 Token 写进 `.env.deploy.local`（已被 `.gitignore` 忽略），之后直接 `npm run deploy`。


---

## 🛠 技术栈

| 层 | 技术 |
| --- | --- |
| 构建 | Vite 5 + TypeScript 5 |
| UI | React 18 + Tailwind CSS 3 |
| 路由 | React Router 6（HashRouter） |
| 地图 | Leaflet 1.9 + CARTO 瓦片 |
| 图表 | Recharts 2 |
| 图标 | lucide-react |
| 推理 | TensorFlow.js + MobileNetV2（静态托管在 `public/model/`） |
| 存储 | localStorage |

---

## 📁 目录结构

```
bird/
├── public/
│   ├── bird-images/        # 鸟种插画
│   ├── spot-images/        # 观鸟点封面
│   ├── model/mobilenet/    # MobileNetV2 模型（model.json + 4 个权重分片）
│   └── tf.min.js           # TensorFlow.js 运行库
├── src/
│   ├── data/
│   │   ├── birds.ts        # 鸟种图鉴数据
│   │   ├── spots.ts        # 观鸟点数据
│   │   ├── imagenet-map.ts # ImageNet 类别 → 鸟种映射
│   │   ├── imagenet-classes.json
│   │   └── types.ts
│   ├── lib/recognizer.ts   # 识别引擎（TF.js + 视觉特征融合）
│   ├── hooks/useRecords.ts # 观鸟记录状态与持久化
│   ├── pages/              # 首页 / 百科 / 详情 / 地图 / 识鸟 / 记录
│   └── components/RecordToast.tsx
└── tools/                  # 图片生成脚本与规格
```

---

## 🖼️ 图片素材

鸟种插画与观鸟点封面由 `tools/gen_bird_images.py` 调用图像生成接口批量产出，规格保存在 `tools/*-image-specs.json`。重新生成：

```bash
python3 tools/gen_bird_images.py 5             # 鸟种插画，5 个并发
python3 tools/gen_bird_images.py 3 --spots     # 观鸟点封面
```

> 封面图为 **AI 生成示意图**，仅用于界面展示，不代表实际样貌。

---

## 🐾 观鸟礼仪

- 拍摄保护鸟类请使用长焦镜头并保持足够距离
- 禁止使用闪光灯、播放鸣叫录音
- 请勿投喂、惊扰或追赶野生动物
- 进入自然保护区前请查阅最新管理公告

---

## 📄 数据说明与免责声明

鸟种信息参考《中国香港鸟类名录》《深圳野生动物志》及公开科普资料整理，**仅供观鸟参考**，具体记录以官方发布为准。保护等级标注采用 IUCN 红色名录体系。

## 📄 License

MIT
