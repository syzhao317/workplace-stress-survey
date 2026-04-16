# 推仓库前建议

当前目录里有两类内容不建议公开推到代码仓库：

- `data/submissions.json`
  里面是本地填写记录，包含真实答题数据
- `文档资料/`
  里面是客户题库、技术规范和参考资料，通常不适合公开仓库存放

这两项已经加入 `.gitignore`。

## 推荐推送步骤

在当前目录执行：

```powershell
git init
git add .
git status
```

重点确认：

- `data/submissions.json` 没有出现在暂存区
- `文档资料/` 没有出现在暂存区
- `node_modules/` 没有出现在暂存区

确认无误后再提交：

```powershell
git commit -m "Prepare deployable work stress assessment"
```

然后关联远程仓库并推送：

```powershell
git branch -M main
git remote add origin 你的仓库地址
git push -u origin main
```

## 推送后下一步

推送完成后，按 `DEPLOY_RENDER.md` 在 Render 中通过 `Blueprint` 创建服务。

部署成功后：

- 问卷首页：`https://你的域名.onrender.com/index.html`
- 手机版问卷：`https://你的域名.onrender.com/mobile.html`
- 后台首页：`https://你的域名.onrender.com/admin.html`
