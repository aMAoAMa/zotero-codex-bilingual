# Zotero Codex 双语 PDF

在 Windows 上右键 Zotero 文献，用已登录 ChatGPT 的 Codex 翻译 PDF。插件把每张原页及其中文译页依次写入一份新附件，可以直接对照图表、公式和正文。

## 原项目与作者

本插件的工作流程受 **guaguastandup** 的 **Zotero PDF2zh** 启发。感谢原作者及贡献者在 Zotero 论文翻译方面的工作。本仓库独立实现了 Codex 调用、译页排版和附件导入。[原作者主页](https://github.com/guaguastandup) · [原项目 Zotero PDF2zh](https://github.com/guaguastandup/zotero-pdf2zh)

## 安装

1. 准备 Windows、Zotero 10、Python 3.13 和已使用 ChatGPT 账号登录的 Codex 桌面端。
2. 下载并解压完整项目，在包含 `translate.py` 的目录打开 PowerShell。执行以下命令，为此插件创建专用环境。

   ```powershell
   py -3.13 -m venv runtime
   .\runtime\Scripts\python.exe -m pip install PyMuPDF==1.26.7
   ```

3. 在 Zotero 的「工具 → 插件」窗口中拖入项目里的 `Codex-Bilingual-PDF-1.0.2.xpi`。
4. 右键一个已下载的 PDF 附件，选择「用 Codex 生成双语 PDF」。首次提示时输入包含 `translate.py` 和 `runtime` 的文件夹完整路径。后续使用时请保留该目录。

## 翻译范围

插件将可提取的正文按页发送给 Codex，使用当前 ChatGPT 账号的额度。原页保留图表，译页按中文长度自动分页。图片内的文字需要事先做 OCR。含有文本的文档中，无文本页仅保留原页。对于全扫描文档，插件会提示先做 OCR。

## 源码

- `bootstrap.js` 注册右键菜单，启动翻译进程，显示进度，并将完成的译本导入 Zotero。
- `translate.py` 提取 PDF 正文，经标准输入交给 Codex，并用 PyMuPDF 排版译页。
- `manifest.json` 声明插件标识和兼容版本。`prefs.js` 声明翻译程序目录设置。

已在 Windows 上用短文本和空白页样例验证翻译及 PDF 输出。1.0.2 已在 Windows 的 Zotero 10.0.10 独立测试配置中通过加载验证。
