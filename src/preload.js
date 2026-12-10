const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  appInfo: () => ipcRenderer.invoke('app:info'),
  listExams: () => ipcRenderer.invoke('exams:list'),
  openGuide: (id) => ipcRenderer.invoke('guide:open', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  clearKey: () => ipcRenderer.invoke('settings:clearKey'),
  listModels: (apiKeyOverride) => ipcRenderer.invoke('models:list', apiKeyOverride),
  pickFiles: () => ipcRenderer.invoke('files:pick'),
  listHistory: () => ipcRenderer.invoke('history:list'),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  listQuestions: () => ipcRenderer.invoke('questions:list'),
  upsertQuestion: (rec) => ipcRenderer.invoke('questions:upsert', rec),
  clearQuestions: () => ipcRenderer.invoke('questions:clear'),
  listUsage: () => ipcRenderer.invoke('usage:list'),
  addHistory: (entry) => ipcRenderer.invoke('history:add', entry),
  listBank: () => ipcRenderer.invoke('bank:list'),
  getLearn: () => ipcRenderer.invoke('learn:get'),
  listLessons: () => ipcRenderer.invoke('lessons:list'),
  generateLesson: (id) => ipcRenderer.invoke('lessons:generate', id),
  generateBank: (payload) => ipcRenderer.invoke('bank:generate', payload),
  pollBank: () => ipcRenderer.invoke('bank:poll'),
  cancelBank: (id) => ipcRenderer.invoke('bank:cancel', id),
  clearBank: () => ipcRenderer.invoke('bank:clear'),
  exportBank: () => ipcRenderer.invoke('bank:export'),
  importBank: () => ipcRenderer.invoke('bank:import'),
  clearUsage: () => ipcRenderer.invoke('usage:clear'),
  loadSession: () => ipcRenderer.invoke('session:load'),
  saveSession: (state) => ipcRenderer.invoke('session:save', state),
  clearSession: () => ipcRenderer.invoke('session:clear'),
  syncGet: () => ipcRenderer.invoke('sync:get'),
  syncSet: (patch) => ipcRenderer.invoke('sync:set', patch),
  syncDisconnect: () => ipcRenderer.invoke('sync:disconnect'),
  syncFiles: () => ipcRenderer.invoke('sync:files'),
  syncApply: (files) => ipcRenderer.invoke('sync:apply', files),
  syncFetch: (req) => ipcRenderer.invoke('sync:fetch', req),
  exportBackup: (payload) => ipcRenderer.invoke('backup:export', payload),
  importBackup: () => ipcRenderer.invoke('backup:import'),
  ttsStatus: () => ipcRenderer.invoke('tts:status'),
  ttsInstall: () => ipcRenderer.invoke('tts:install'),
  ttsSynthesize: (text, speed) => ipcRenderer.invoke('tts:synthesize', { text, speed }),
  ttsFallback: (text, speed) => ipcRenderer.invoke('tts:fallback', { text, speed }),
  send: (payload) => ipcRenderer.invoke('chat:send', payload),
  abort: (requestId) => ipcRenderer.invoke('chat:abort', requestId),
  onMessage: (cb) => {
    const fn = (_e, data) => cb(data);
    ipcRenderer.on('chat:message', fn);
    return () => ipcRenderer.removeListener('chat:message', fn);
  },
  onDelta: (cb) => {
    const fn = (_e, data) => cb(data);
    ipcRenderer.on('chat:delta', fn);
    return () => ipcRenderer.removeListener('chat:delta', fn);
  },
});
