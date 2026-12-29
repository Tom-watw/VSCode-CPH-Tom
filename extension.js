const vscode = require('vscode');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { stat } = require('node:fs/promises');

const viewId = 'cph-tom.manager';
const storageKey = 'problemStorage';
const defaults = { mode: 'workspace', path: '' };

function isValidWindowsPath(value) {
  // 盘符路径和 UNC 路径都需要完整的根，不能依赖当前驱动器。
  const name = value.replaceAll('\\', '/');
  const unc = name.startsWith('//');
  if (!unc && !/^[a-z]:\//i.test(name)) return false;
  const parts = name.slice(2).split('/');
  if (unc && (!parts[0] || !parts[1])) return false;

  // Windows 有时会悄悄去掉末尾的点和空格，先按原输入检查。
  return parts.every((part, index) => {
    const inShareRoot = unc && index < 2;
    if (part === '.' || part === '..') return !inShareRoot;
    if (part.length > 255 || /[<>:"|?*\x00-\x1f]|[. ]$/.test(part)) return false;
    return inShareRoot || !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(part);
  });
}

async function validateFolder(value) {
  const invalid = '路径不合法';
  if (typeof value !== 'string' || !path.isAbsolute(value) || value.includes('\0')) return invalid;
  if (process.platform === 'win32' && !isValidWindowsPath(value)) return invalid;
  try {
    if (!(await stat(value)).isDirectory()) return invalid;
  } catch (error) {
    return error.code === 'ENOENT' ? '路径不存在' : invalid;
  }
}

function activate(context) {
  let activeView;
  let ready = false;
  let pendingOpen = false;

  function showPendingSettings() {
    if (!pendingOpen || !ready || !activeView) return;
    pendingOpen = false;
    activeView.webview.postMessage({
      type: 'open',
      value: context.globalState.get(storageKey, defaults)
    });
  }

  const provider = {
    resolveWebviewView(view) {
      activeView = view;
      ready = false;
      const { webview } = view;
      const media = vscode.Uri.joinPath(context.extensionUri, 'media');
      webview.options = { enableScripts: true, localResourceRoots: [media] };

      const listener = webview.onDidReceiveMessage(async message => {
        if (view !== activeView) return;
        const reply = data => {
          if (view === activeView) return webview.postMessage(data);
        };
        if (message?.type === 'ready') {
          ready = true;
          showPendingSettings();
        } else if (message?.type === 'browse') {
          try {
            const result = await vscode.window.showOpenDialog({
              title: '选择题目数据存储位置', openLabel: '选择文件夹',
              canSelectFiles: false, canSelectFolders: true, canSelectMany: false
            });
            reply({ type: 'picked', path: result?.[0]?.fsPath });
          } catch {
            reply({ type: 'error', text: '无法打开文件夹选择窗口，请手动输入路径。' });
          }
        } else if (message?.type === 'save') {
          const { mode, path: folder } = message;
          if (mode !== 'workspace' && mode !== 'custom') return;
          if (mode === 'custom') {
            const error = await validateFolder(folder);
            if (error) return reply({ type: 'error', text: error });
          }
          const value = {
            mode,
            path: mode === 'custom' ? folder : context.globalState.get(storageKey, defaults).path
          };
          try {
            await context.globalState.update(storageKey, value);
            reply({ type: 'saved' });
          } catch {
            reply({ type: 'error', text: '保存偏好设置失败，请重试。' });
          }
        }
      });
      view.onDidDispose(() => {
        listener.dispose();
        if (view === activeView) activeView = undefined;
      });
      webview.html = getHtml(webview, media);
    }
  };

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(viewId, provider, {
      webviewOptions: { retainContextWhenHidden: true }
    }),
    vscode.commands.registerCommand('cph-tom.openSettings', async () => {
      pendingOpen = true;
      if (!activeView?.visible) await vscode.commands.executeCommand(viewId + '.focus');
      showPendingSettings();
    })
  );
}

function getHtml(webview, media) {
  const resource = name => webview.asWebviewUri(vscode.Uri.joinPath(media, name));
  const nonce = randomBytes(16).toString('hex');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>CPH-Tom</title>
  <link rel="stylesheet" href="${resource('settings.css')}">
  <script defer nonce="${nonce}" src="${resource('settings.js')}"></script>
</head>
<body>
  <dialog aria-labelledby="title">
    <form>
      <fieldset>
        <header>
          <h1 id="title">偏好设置</h1>
          <button class="icon" type="button" id="close" aria-label="关闭" title="关闭">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>
          </button>
        </header>
        <div class="setting">
          <span id="location">题目数据<wbr>存储位置</span>
          <div class="choices" role="radiogroup" aria-labelledby="location">
            <label><input type="radio" name="mode" value="workspace" checked>工作区内 .cph-tom 文件夹</label>
            <label><input type="radio" name="mode" value="custom">指定路径</label>
          </div>
        </div>
        <div id="custom" hidden>
          <input id="folder" type="text" aria-label="题目数据文件夹路径" aria-describedby="error"
                 placeholder="输入文件夹绝对路径" spellcheck="false" autocomplete="off">
          <button class="icon" type="button" id="browse" aria-label="选择文件夹" title="选择文件夹">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M1.5 13.5v-11h5l1.8 2h6.2v9zM1.5 6.5h13"/>
            </svg>
          </button>
        </div>
        <div id="error" role="alert"></div>
        <footer>
          <button type="button" id="cancel">取消</button>
          <button type="submit">保存</button>
        </footer>
      </fieldset>
    </form>
  </dialog>
</body>
</html>`;
}

module.exports = { activate };
