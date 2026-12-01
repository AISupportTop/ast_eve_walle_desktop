const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPet', {
  setIgnoreMouse(ignore) {
    ipcRenderer.send('pet:ignore-mouse', Boolean(ignore));
  },
  onCommand(callback) {
    ipcRenderer.on('pet:command', (_event, cmd) => callback(cmd));
  },
  tts(who, text) {
    return ipcRenderer.invoke('pet:tts', { who, text });
  },
  stt(wavBuffer) {
    return ipcRenderer.invoke('pet:stt', wavBuffer);
  },
  runAction(action) {
    return ipcRenderer.invoke('pet:action', action);
  },
  aiStatus() {
    return ipcRenderer.invoke('pet:ai-status');
  },
  startDiscussion(topic, mode = 'socratic') {
    return ipcRenderer.invoke('pet:discuss', { topic, mode });
  },
  onDiscussStep(callback) {
    ipcRenderer.on('pet:discuss-step', (_event, payload) => callback(payload));
  },
  saveMeeting(meeting) {
    return ipcRenderer.invoke('pet:save-meeting', meeting);
  },
  listHistory() {
    return ipcRenderer.invoke('pet:list-history');
  },
  deleteHistory(opts) {
    return ipcRenderer.invoke('pet:delete-history', opts);
  },
  openConfig() {
    return ipcRenderer.invoke('pet:open-config');
  },
});
