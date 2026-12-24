const enabled = document.getElementById('enabled')
const status = document.getElementById('status')
const defaults = { privacyMode: false, showCover: true, showTimestamps: true,
  hidePaused: false, showBrowsing: true, showButtons: true, links: true, statusDisplay: 'name' }

async function refresh() {
  const state = await chrome.runtime.sendMessage({ kind: 'status' })
  enabled.checked = state.enabled
  const message = !state.enabled ? 'Actividad desactivada' : state.error || (state.connected ? 'Conectado a Discord' : 'Esperando a Discord de escritorio')
  if (status.textContent !== message) status.textContent = message
}

enabled.addEventListener('change', async () => {
  await chrome.runtime.sendMessage({ kind: 'toggle', enabled: enabled.checked })
  refresh()
})

refresh()
// La conexión puede completarse después de abrir la ventana.
setInterval(() => {
  if (!document.hidden && enabled.checked) refresh()
}, 1500)

chrome.storage.local.get(defaults).then(settings => {
  for (const input of document.querySelectorAll('[data-setting]')) {
    const isSelect = input.tagName === 'SELECT'
    if (isSelect) input.value = settings[input.dataset.setting]
    else input.checked = settings[input.dataset.setting]
    input.addEventListener('change', async () => {
      await chrome.storage.local.set({ [input.dataset.setting]: isSelect ? input.value : input.checked })
      chrome.runtime.sendMessage({ kind: 'refresh' })
    })
  }
})
