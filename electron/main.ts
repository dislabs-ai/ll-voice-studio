import { app, BrowserWindow, dialog, shell } from 'electron';
import path from 'node:path';
import { start } from '../server/start.ts';

async function open() {
  // พอร์ตประจำ 8793 ให้โปรแกรม AI ตั้งค่าครั้งเดียว ถ้าถูกใช้อยู่ค่อยเลือกพอร์ตว่าง
  const [data, web] = [app.getPath('userData'), path.join(__dirname, 'web')];
  const url = await start(data, 8793, web).catch(() => start(data, 0, web));
  const win = new BrowserWindow({ width: 1200, height: 800, autoHideMenuBar: true, webPreferences: { sandbox: true } });
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith('https://')) shell.openExternal(target);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, target) => { if (!target.startsWith(url)) e.preventDefault(); });
  await win.loadURL(url);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());
  app.whenReady().then(open).catch((e) => { dialog.showErrorBox('LL-Voice Studio', String(e?.message ?? e)); app.quit(); });
  app.on('window-all-closed', () => app.quit());
}
