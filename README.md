# 文件夹说明

本目录当前按“运行文件在根目录、资料统一归档”的方式整理。

## 根目录

- `index.html`：问卷首页
- `admin.html`：后台概览页
- `admin-detail.html`：后台明细页
- `app.js`：问卷前端逻辑与报告生成
- `admin-console.js`：后台页面逻辑
- `survey-data.js`：题库与题目结构
- `styles.css`：前后台共用样式
- `server.js`：本地 Node 后端，提供提交、查询、导出接口
- `package.json`：本地启动配置
- `launch-local-app.ps1`：启动后端并打开页面
- `一键打开问卷首页.cmd`：打开问卷首页
- `一键打开数据后台.cmd`：打开数据后台

## 数据目录

- `data/submissions.json`：本地提交数据

## 文档资料

- `文档资料/需求文档/`：客户题库与技术规范
- `文档资料/心理学参考资料/`：心理学参考文献 PDF

## 启动方式

可直接双击：

- `一键打开问卷首页.cmd`
- `一键打开数据后台.cmd`

也可在当前目录执行：

```powershell
npm start
```

## 正式部署

如需长期公网访问，建议使用 Render 部署。

- 部署说明见 `DEPLOY_RENDER.md`
- 手机版公网入口部署后可访问：`/mobile.html`
- 后台入口部署后可访问：`/admin.html`
