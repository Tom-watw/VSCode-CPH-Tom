const vscode = require('vscode');

function activate(context) {
  const provider = {
    resolveWebviewView(view) {
      view.webview.html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'">
  <title>CPH-Tom</title>
</head>
<body></body>
</html>`;
    }
  };
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('cph-tom.manager', provider)
  );
}

module.exports = { activate };
