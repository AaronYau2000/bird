# 🐦 观鸟志 Birding · 深圳与香港观鸟指南

一个面向华南都市观鸟者的开源 Web 应用：**观鸟百科全书 + 观鸟地图 + 浏览器端 AI 识鸟 + 观鸟记录**。

完全静态部署在 GitHub Pages，无需后端服务器，照片识别在浏览器本地完成。

---

## ✨ 功能

### 1. 观鸟百科全书
- 收录 **深圳与中国香港** 地区有代表性的 **60+ 个鸟种**
- 每个鸟种包含：中文名 / 拉丁学名 / 英文名 / 科属 / IUCN 保护等级 / 体长翼展体重 / 简介 / 识别特征 / 栖息环境 / 食性 / 鸣声 / 观察建议
- **深圳与香港分别标注出现类型**（留鸟 / 冬候鸟 / 夏候鸟 / 过境鸟 / 罕见）
- **12 个月出现月份热力图**，直观展示何时能见到
- 支持按中文名、学名、英文名、科类、标签、季节状态全文筛选
- 详情页还会列出「哪些观鸟点能看到这只鸟」

### 2. 观鸟地图
- 基于 **Leaflet + CARTO 瓦片**，覆盖深圳与香港全域
- **12 个精选观鸟点**，含米埔、深圳湾红树林、大鹏半岛、梧桐山、西贡等
- 交互式标记（标记内数字 = 推荐指数 1–5），点击展开详情面板：
  - 观鸟点介绍、最佳时段、栖息地类型、交通方式、设施
  - **按科属分组的可能出现鸟种清单**，每个鸟种带缩略图并可跳转图鉴
  - 注意事项与保护提示
- **月份滑块**：按月份筛选当季最值得去的地方
- **区域切换**：全部 / 深圳 / 香港
- **一键定位**到你的当前位置（浏览器地理定位）

### 3. AI 鸟种识别（浏览器本地运行）
- 上传照片 → **TensorFlow.js + MobileNetV2** 在你的浏览器里推理
- **照片永不离开设备**，模型与推理全程本地，零 API Key、零后端
- 输出 **相似度百分比** 与候选鸟种排行
- 双引擎融合：
  - **模型通道**：ImageNet-1000 分类 → 映射到图鉴鸟种
  - **视觉通道**：颜色直方图（4×4×4）+ 感知哈希（aHash 64bit）与图鉴插画逐一比对
  - 两条通道加权融合得到更稳健的相似度
- 展示模型原始输出，便于理解判断依据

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
