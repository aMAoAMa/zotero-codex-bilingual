/* Zotero 10（Windows）插件入口。工作流程灵感来自 guaguastandup 的
 * Zotero PDF2zh：https://github.com/guaguastandup/zotero-pdf2zh */
const LABEL = "用 Codex 生成双语 PDF";
const ROOT_PREF = "extensions.codexBilingualPdf.workerFolder";
var menuKey;
var running = false;

function localFile(path) {
    const file = Components.classes["@mozilla.org/file/local;1"]
        .createInstance(Components.interfaces.nsIFile);
    file.initWithPath(path);
    return file;
}

function child(folder, name) {
    const file = folder.clone();
    file.append(name);
    return file;
}

function runtimeFiles(path) {
    // 两个文件必须属于同一套安装，避免误用系统 Python 或其他插件的环境。
    if (!path) return null;
    try {
        const dir = localFile(path);
        const worker = child(dir, "translate.py");
        const python = child(child(child(dir, "runtime"), "Scripts"), "pythonw.exe");
        if (worker.isFile() && python.isFile()) return {worker, python};
    } catch (_) {}
    return null;
}

function selected() {
    const items = Zotero.getActiveZoteroPane()?.getSelectedItems() || [];
    return items.length === 1 ? items[0] : null;
}

async function translate() {
    if (running) return;
    running = true;
    const win = Zotero.getMainWindow();
    let job, timer, progress;
    try {
        let item = selected();
        if (item?.isRegularItem()) item = await item.getBestAttachment();
        if (!item?.isPDFAttachment()) throw Error("请选择一个 PDF 附件或带 PDF 的文献条目。");
        const library = Zotero.Libraries.get(item.libraryID);
        if (!library.editable || !library.filesEditable) throw Error("当前文库没有附件写入权限。");
        const source = await item.getFilePathAsync();
        if (!source || !localFile(source).exists()) throw Error("请先下载这个 PDF 附件。");
        let root = Zotero.Prefs.get(ROOT_PREF, true);
        while (!runtimeFiles(root)) {
            root = win.prompt("请输入包含 translate.py 和 runtime 的独立插件目录。", root || "");
            if (!root) return;
            root = root.trim().replace(/^"|"$/g, "").replaceAll("/", "\\");
        }
        Zotero.Prefs.set(ROOT_PREF, root, true);
        const {worker, python} = runtimeFiles(root);
        // 每次生成独立任务目录，进度、错误信息和译本都通过该目录交接。
        job = child(Zotero.getTempDirectory(), "codex-bilingual");
        job.createUnique(Components.interfaces.nsIFile.DIRECTORY_TYPE, 0o700);
        progress = new Zotero.ProgressWindow({closeOnClick: false});
        progress.changeHeadline(LABEL);
        const line = new progress.ItemProgress("", "正在连接 Codex…");
        progress.show();
        timer = win.setInterval(async () => {
            try { line.setText(await Zotero.File.getContentsAsync(child(job, "status.txt"))); }
            catch (_) {}
        }, 1500);
        try {
            await Zotero.Utilities.Internal.exec(python, ["-I", worker.path, source, job.path]);
        } catch (e) {
            const detail = child(job, "error.txt");
            throw Error(detail.exists() ? await Zotero.File.getContentsAsync(detail) : String(e));
        }
        const report = JSON.parse(await Zotero.File.getContentsAsync(child(job, "done.json")));
        // 子附件挂回原文献；独立 PDF 的译本沿用原附件所在的分类。
        const attachment = await Zotero.Attachments.importFromFile({
            file: child(job, "bilingual.pdf"),
            libraryID: item.libraryID,
            parentItemID: item.parentItemID || undefined,
            collections: item.parentItemID ? undefined : item.getCollections(),
            title: item.getField("title") + " · Codex 双语",
            contentType: "application/pdf"
        });
        win.clearInterval(timer);
        await Zotero.getActiveZoteroPane().selectItem(attachment.id);
        line.setText("已翻译 " + report.translated + " 页，保留无文本原页 " + report.skipped + " 页。");
        line.setProgress(100);
        progress.startCloseTimer(6000);
    } catch (e) {
        progress?.close();
        win.alert(LABEL + "\n" + e.message);
    } finally {
        if (timer) win.clearInterval(timer);
        running = false;
        if (job?.exists()) job.remove(true);
    }
}

async function startup({id}) {
    await Zotero.initializationPromise;
    menuKey = Zotero.MenuManager.registerMenu({
        menuID: "translate-pdf", pluginID: id, target: "main/library/item",
        menus: [{
            menuType: "menuitem",
            onShowing(event, context) {
                const item = selected();
                context.menuElem.setAttribute("label", LABEL);
                context.setVisible(!!(item?.isRegularItem() || item?.isPDFAttachment()));
                context.setEnabled(!running);
            },
            onCommand() { void translate(); }
        }]
    });
}

function shutdown() {
    if (menuKey) Zotero.MenuManager.unregisterMenu(menuKey);
}
function install() {}
function uninstall() {}
