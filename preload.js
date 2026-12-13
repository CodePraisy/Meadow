'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const call = async (channel, ...args) => {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (!r.ok) throw new Error(r.error);
  return r.data;
};

contextBridge.exposeInMainWorld('meadow', {
  platform: process.platform,
  pickBank: kind => call('bank:pick', kind),
  loadBank: p => call('bank:load', p),
  loadSample: () => call('bank:loadSample'),
  reloadBank: id => call('bank:reload', id),
  bankSummary: id => call('bank:summary', id),
  recentBanks: () => call('bank:recent'),
  forgetRecent: p => call('bank:forgetRecent', p),
  newBank: () => call('bank:newFromTemplate'),
  resetAll: id => call('bank:resetAll', id),

  getQuestion: (b, q) => call('question:get', b, q),
  saveDraft: (b, q, a) => call('question:draft', b, q, a),
  questionTime: (b, q, ms) => call('question:time', b, q, ms),
  submit: (b, q, a, g, o) => call('question:submit', b, q, a, g, o),
  resetTest: (b, all) => call('test:reset', b, { all: !!all }),
  pauseTest: (b, on) => call('test:pause', b, !!on),
  advanceTest: (b, q) => call('test:advance', b, q),
  saveAiGuide: () => call('guide:saveAi'),
  aiGuideText: () => call('guide:aiText'),
  selfScore: (b, q, sub, marks) => call('question:selfScore', b, q, sub, marks),
  extendTest: (b, min, unlock) => call('test:extend', b, min, !!unlock),
  flagQuestion: (b, q, on) => call('question:flag', b, q, !!on),
  run: (b, q, files, stdin) => call('question:run', b, q, files, stdin),
  reveal: (b, q, why) => call('question:reveal', b, q, why),
  newVariant: (b, q) => call('question:newVariant', b, q),
  resetQuestion: (b, q) => call('question:reset', b, q),

  setMode: (b, patch) => call('mode:set', b, patch),
  finishTest: b => call('test:finish', b),
  newAttempt: (b, opts) => call('attempt:new', b, opts),
  selectAttempt: (b, n) => call('attempt:select', b, n),
  testPresence: (b, here) => call('test:presence', b, here),
  exportResults: b => call('bank:export', b),

  aiStatus: () => call('ai:status'),
  aiSetKey: key => call('ai:setKey', key),
  aiClearKey: () => call('ai:clearKey'),
  aiSetModel: m => call('ai:setModel', m),
  aiTest: () => call('ai:test'),
  aiExplain: (b, q, s) => call('ai:explain', b, q, s),
  aiFollowUp: (b, q, s, text) => call('ai:followUp', b, q, s, text),

  listNotes: b => call('notes:list', b),
  readNote: p => call('notes:read', p),
  addNotes: (b, folder) => call('notes:add', b, folder),
  removeNote: (b, p) => call('notes:remove', b, p),
  guide: which => call('notes:guide', which),

  openPath: p => call('shell:open', p),
  showInFolder: p => call('shell:show', p),
  openExternal: u => call('shell:external', u),
  getSettings: () => call('settings:get'),
  setSettings: s => call('settings:set', s),
  toolStatus: () => call('tools:status'),
  appInfo: () => call('app:info'),
  openAppFolder: () => call('app:openFolder'),
  winAction: a => call('win:action', a),
  setTitleBar: (color, symbolColor) => call('win:titlebar', color, symbolColor),
  updateStatus: () => call('update:status'),
  updateCheck: () => call('update:check'),
  updateDownload: () => call('update:download'),
  updateInstall: () => call('update:install'),
  onUpdate: fn => ipcRenderer.on('update', (_e, s) => fn(s)),

  onMenu: fn => ipcRenderer.on('menu', (_e, cmd, arg) => fn(cmd, arg))
});
