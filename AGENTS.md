# 华工校竞 (SCUT CompHub) — AGENTS.md

面向华南理工大学在校本科生与研究生的学科竞赛信息聚合平台（V1.0 静态优先架构）。

## 1. 目录结构与 Agent 职责边界

```text
scut-comp/
├── AGENTS.md                 # 全局唯一规范（修改数据字段前必须先同步本文件）
├── data/
│   └── competitions.json     # 前后端唯一数据契约
├── web/                      # 前端目录（Vite + React + TypeScript + Tailwind CSS）
├── scraper/                  # 数据抓取、附件解析、AI 结构化提取与校验脚本（Python 3.11+）
│   ├── fixtures/             # 本地保存的官网 HTML 测试样例
│   └── tests/                # pytest 单元测试
└── .github/
    └── workflows/            # GitHub Actions 定时抓取与自动提 PR 工作流
```

- **前端任务边界：** 仅修改 `web/`（初始化阶段可向 `data/competitions.json` 写入种子测试数据）。禁止引入后端服务、数据库、用户登录、评论区、组队广场或 CMS。
- **爬虫与 CI 任务边界：** 仅修改 `scraper/`、`.github/workflows/` 与 `data/competitions.json`。禁止修改 `web/` 下的任何文件。

## 2. 核心数据契约 (`data/competitions.json`)

`data/competitions.json` 的顶层结构为 JSON 数组，每个元素必须严格符合以下 Schema：

```json
{
  "id": "scut-2026-mcm-01",
  "title": "2026年全国大学生数学建模竞赛（华工校内选拔）",
  "short_name": "国赛数模",
  "category": ["数学建模", "全学科通用"],
  "target_majors": ["不限专业"],
  "campuses": ["五山", "大学城", "国际校区"],
  "scut_level": "国家级",
  "scut_tier": "校定A类",
  "benefit_tags": ["保研参考", "创新学分", "综测加分"],
  "organizer": "教务处 / 数学学院",
  "deadlines": {
    "school_signup": "2026-06-15T23:59:00+08:00",
    "official_signup": "2026-08-20T23:59:00+08:00",
    "submission": "2026-09-07T20:00:00+08:00"
  },
  "team_rule": {
    "min_size": 3,
    "max_size": 3,
    "cross_major_allowed": true
  },
  "summary": "本科生3人组队参赛，需先通过华工校内选拔赛确定正式推荐名额，免收校内报名费。",
  "source": {
    "url": "[https://jw.scut.edu.cn/example](https://jw.scut.edu.cn/example)",
    "platform": "教务处官网",
    "published_at": "2026-05-10"
  },
  "meta": {
    "content_hash": "sha256-hex-string",
    "review_status": "published",
    "is_verified": true,
    "updated_at": "2026-05-11T08:30:00+08:00"
  }
}
```

### 强约束枚举与业务规则
- **`category` 允许值（可多选）：** `["数学建模", "电子与硬件", "计算机与AI", "光电与物理", "机械与机器人", "创新创业", "文商与外语", "艺术与设计", "全学科通用", "其他"]`
- **`campuses` 允许值（可多选）：** `["五山", "大学城", "国际校区"]`
- **`scut_level` 允许值（单选）：** `"国家级" | "省级" | "校级" | "院级"`
- **`scut_tier` 允许值（单选或 null）：** `"校定A类" | "校定B类" | "校定C类" | null`
- **`benefit_tags` 允许值（可多选）：** `["保研参考", "创新学分", "综测加分", "免报名费", "有奖金"]`
- **`review_status` 允许值：** `"published" | "archived"`（采用 GitOps PR 审核流：爬虫新抓条目直接写为 `"published"` 并在 PR 中等待人工核对合并；前端只渲染 `"published"` 条目）。
- **日期规则：** 所有 `deadlines` 字段必须使用带 `+08:00` 时区的 ISO 8601 字符串，原文未提及或无法推算时填 `null`，**严禁猜测编造日期**。
- **动态状态计算（仅前端实时计算，不落库）：**
  - 取有效报名截止日 `effective_deadline = deadlines.school_signup ?? deadlines.official_signup`。
  - 若 `effective_deadline` 为 `null`：状态为 `upcoming`（时间待定/预告）。
  - 若当前时间 > `effective_deadline`：状态为 `closed`（已截止）。
  - 若剩余时间 ≤ 7 天：状态为 `urgent`（即将截止，高亮标红）。
  - 其余情况：状态为 `open`（报名中）。

## 3. 工程规范与安全红线

1. **前端静态构建兼容：** `web/` 部署于 Cloudflare Pages（Root directory 设为 `web`，Build command 为 `npm run build`）。在 `vite.config.ts` 中配置 `server.fs.allow: ['..']`，通过相对路径直接静态导入 `../data/competitions.json`，确保打包时内联进 `dist/`，不依赖运行时接口。
2. **合规免责声明：** 网站页脚必须常驻显示：“华工校竞为学生自发维护的非官方信息聚合平台，所有赛事时间、分级与加分政策请以华南理工大学教务处、校团委及主办方官方原通知为准。”
3. **密钥安全：** 严禁在任何代码、配置文件或测试日志中硬编码 API Key。大模型调用统一通过环境变量 `GEMINI_API_KEY` 读取。
4. **容错底线：** 爬虫单条通知抓取、附件解析或 AI 提取失败时，必须记录结构化错误日志并跳过该条，严禁中断整批流水线；严禁覆盖或篡改已存在的 `is_verified: true` 记录。

## 4. 验收命令（每次提交前必须执行并通过）

- **前端检查与构建：** `cd web && npm run lint && npm run build`
- **后端单测与数据校验：** `cd scraper && pytest -v && python validate_data.py`