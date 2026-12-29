# CPH-Tom

面向算法竞赛的 VS Code 扩展。v1.0.0 在活动栏添加兔子头图标，点击即可打开 CPH-Tom 空白侧栏。本版尚未实现测试用例管理或运行功能。

## 安装

使用 VS Code 1.100.0 或更高版本。下载仓库根目录的 `cph-tom-1.0.0.vsix`，在扩展视图的“…”菜单中选择“从 VSIX 安装…”，选中该文件。

## 打包

在仓库根目录运行 `npx @vscode/vsce package --no-dependencies`。每次发布将完整的 `cph-tom-<版本号>.vsix` 提交至根目录，保留历史版本。
