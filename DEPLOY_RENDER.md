# Render 部署说明

这套问卷当前最适合部署到 **Render Web Service + Persistent Disk**：

- 前端页面和后台都由 `server.js` 统一提供
- 填写数据写入 `submissions.json`
- Render 的持久磁盘可以保存长期数据，不会因为重启丢失

## 1. 准备代码仓库

把当前项目推到一个 Git 仓库，例如 GitHub：

```powershell
git init
git add .
git commit -m "Prepare deployable work stress assessment"
```

然后创建远程仓库并推送。

## 2. 在 Render 创建服务

1. 登录 Render
2. 选择 `New +`
3. 选择 `Blueprint`
4. 连接你的 Git 仓库
5. Render 会自动识别根目录下的 `render.yaml`

它会自动创建：

- 一个 Web Service
- 一个持久磁盘
- 健康检查路径 `/api/health`

## 3. 关键配置

`render.yaml` 中已经固定了这些部署参数：

- 运行方式：Docker
- 对外端口：`8080`
- 数据目录：`/var/data/work-stress`
- 健康检查：`/api/health`

服务启动后，问卷和后台地址分别是：

- 问卷首页：`https://你的域名.onrender.com/index.html`
- 手机版问卷：`https://你的域名.onrender.com/mobile.html`
- 后台首页：`https://你的域名.onrender.com/admin.html`

## 4. 数据持久化说明

线上提交数据不会写回仓库，而是写到持久磁盘：

```text
/var/data/work-stress/submissions.json
```

这意味着：

- 服务重启不会丢数据
- 重新部署不会覆盖已有填写数据
- 迁移环境时需要备份这个文件

## 5. 上线后建议

建议上线后立刻完成以下检查：

1. 打开 `/api/health`，确认返回 `ok: true`
2. 打开 `/mobile.html`，确认手机端可正常访问
3. 提交一份测试问卷，确认后台 `/admin.html` 能看到数据
4. 导出一次 Excel，确认下载正常

## 6. 后续正式域名

如果后面你有自己的正式域名，可以在 Render 后台绑定自定义域名。

绑定完成后，手机版正式公网链接可以直接使用：

```text
https://你的正式域名/mobile.html
```
