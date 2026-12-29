const vscode = acquireVsCodeApi();
const dialog = document.querySelector('dialog');
const form = document.querySelector('form');
const fields = document.querySelector('fieldset');
const custom = document.getElementById('custom');
const folder = document.getElementById('folder');
const error = document.getElementById('error');

function updateMode() {
  custom.hidden = form.elements.mode.value !== 'custom';
  error.textContent = '';
}

form.addEventListener('change', event => {
  if (event.target.name === 'mode') updateMode();
});
folder.addEventListener('input', () => { error.textContent = ''; });
document.getElementById('close').onclick = () => dialog.close();
document.getElementById('cancel').onclick = () => dialog.close();
dialog.addEventListener('cancel', event => {
  if (fields.disabled) event.preventDefault();
});

document.getElementById('browse').onclick = () => {
  fields.disabled = true;
  vscode.postMessage({ type: 'browse' });
};

form.addEventListener('submit', event => {
  event.preventDefault();
  if (fields.disabled) return;
  const mode = form.elements.mode.value;
  fields.disabled = true;
  vscode.postMessage({ type: 'save', mode, path: folder.value });
});

window.addEventListener('message', ({ data }) => {
  if (data.type === 'open') {
    if (dialog.open) return;
    form.elements.mode.value = data.value.mode;
    folder.value = data.value.path;
    updateMode();
    dialog.showModal();
    form.querySelector(':checked').focus();
  } else if (data.type === 'picked') {
    fields.disabled = false;
    if (data.path) {
      folder.value = data.path;
      error.textContent = '';
    }
    folder.focus();
  } else if (data.type === 'error') {
    fields.disabled = false;
    error.textContent = data.text;
    if (!custom.hidden) folder.focus();
  } else if (data.type === 'saved') {
    fields.disabled = false;
    dialog.close();
  }
});

vscode.postMessage({ type: 'ready' });
