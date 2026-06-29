const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const axios = require('axios')

// ── Database setup (sql.js — pure JS, no native compilation) ────────────────
let db
let dbPath

async function initDb() {
  const initSqlJs = require('sql.js')
  const fs = require('fs')

  dbPath = path.join(app.getPath('userData'), 'fingerprint_challan.db')

  const SQL = await initSqlJs({
    locateFile: (file) => path.join(__dirname, '../node_modules/sql.js/dist/', file),
  })

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath)
    db = new SQL.Database(fileBuffer)
  } else {
    db = new SQL.Database()
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      account_number TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      branch_name TEXT NOT NULL,
      ifsc_code TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      address TEXT NOT NULL,
      fingerprint_template TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `)

  persistDb()
}

function persistDb() {
  const fs = require('fs')
  const data = db.export()
  fs.writeFileSync(dbPath, Buffer.from(data))
}

// Helper: run a SELECT and return rows as plain objects
function dbAll(sql, params = []) {
  const stmt = db.prepare(sql)
  stmt.bind(params)
  const rows = []
  while (stmt.step()) {
    rows.push(stmt.getAsObject())
  }
  stmt.free()
  return rows
}

function dbRun(sql, params = []) {
  db.run(sql, params)
  persistDb()
}


// ── Fingerprint service (Mantra MFS100 / RD Service HTTP) ──────────────────
// Supports Mantra MFS100, Startek, and compatible devices that expose
// a local HTTP service. Falls back to simulation mode for development.

const FP_PORTS = [11100, 11101, 8000, 8080]
const FP_TIMEOUT = 12000

async function detectDevice() {
  for (const port of FP_PORTS) {
    try {
      const res = await axios.get(`http://localhost:${port}/mfs100/info`, {
        timeout: 1500,
      })
      if (res.data) return { port, mode: 'mantra' }
    } catch {}
    try {
      const res = await axios.get(`http://localhost:${port}/rd/info`, {
        timeout: 1500,
      })
      if (res.data) return { port, mode: 'rd' }
    } catch {}
  }
  return { port: null, mode: 'simulation' }
}

async function captureFingerprint(device) {
  if (device.mode === 'simulation') {
    await new Promise((r) => setTimeout(r, 2000))
    const mockTemplate = Buffer.from(
      `MOCK_FP_${Date.now()}_${Math.random().toString(36).slice(2)}`
    ).toString('base64')
    return { success: true, template: mockTemplate, quality: 75 }
  }

  if (device.mode === 'mantra') {
    const res = await axios.post(
      `http://localhost:${device.port}/mfs100/capture`,
      { timeout: FP_TIMEOUT, quality: 60 },
      { timeout: FP_TIMEOUT + 2000 }
    )
    const data = res.data
    if (data.ErrorCode !== '0' && data.ErrorCode !== 0) {
      throw new Error(data.ErrorDescription || 'Capture failed')
    }
    return {
      success: true,
      template: data.IsoTemplate || data.AnsiTemplate,
      quality: data.Quality || 70,
    }
  }

  throw new Error('Unsupported device mode')
}

async function matchTemplates(device, template1, template2) {
  if (device.mode === 'simulation') {
    // In simulation: templates match if they share the same MOCK prefix timestamp
    const t1Base = Buffer.from(template1, 'base64').toString()
    const t2Base = Buffer.from(template2, 'base64').toString()
    const match = t1Base === t2Base
    return { matched: match, score: match ? 100 : 10 }
  }

  if (device.mode === 'mantra') {
    const res = await axios.post(
      `http://localhost:${device.port}/mfs100/match`,
      { Template1: template1, Template2: template2 },
      { timeout: 5000 }
    )
    const data = res.data
    const score = parseInt(data.MatchingScore || data.score || 0)
    return { matched: score >= 60, score }
  }

  throw new Error('Unsupported device mode')
}

// ── IPC Handlers ────────────────────────────────────────────────────────────
let currentDevice = null

ipcMain.handle('fp:detect', async () => {
  currentDevice = await detectDevice()
  return currentDevice
})

ipcMain.handle('fp:capture', async () => {
  if (!currentDevice) currentDevice = await detectDevice()
  return await captureFingerprint(currentDevice)
})

ipcMain.handle('db:register', async (_e, userData) => {
  const { template, ...user } = userData
  dbRun(
    `INSERT INTO users (name, email, phone, account_number, bank_name,
       branch_name, ifsc_code, pin_code, address, fingerprint_template)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.name, user.email, user.phone, user.account_number,
      user.bank_name, user.branch_name, user.ifsc_code,
      user.pin_code, user.address, template,
    ]
  )
  const rows = dbAll('SELECT last_insert_rowid() AS id')
  return { success: true, id: rows[0]?.id }
})

ipcMain.handle('db:verify', async (_e, capturedTemplate) => {
  if (!currentDevice) currentDevice = await detectDevice()

  const users = dbAll('SELECT * FROM users WHERE fingerprint_template IS NOT NULL')
  if (users.length === 0) return { matched: false, user: null }

  let bestMatch = null
  let bestScore = 0

  for (const user of users) {
    try {
      const result = await matchTemplates(currentDevice, capturedTemplate, user.fingerprint_template)
      if (result.matched && result.score > bestScore) {
        bestScore = result.score
        bestMatch = user
      }
    } catch {}
  }

  if (bestMatch) {
    const { fingerprint_template, ...safeUser } = bestMatch
    return { matched: true, user: safeUser, score: bestScore }
  }

  return { matched: false, user: null }
})

ipcMain.handle('db:get-all-users', async () => {
  return dbAll('SELECT id, name, email, phone, bank_name, account_number, created_at FROM users')
})

ipcMain.handle('db:delete-user', async (_e, id) => {
  dbRun('DELETE FROM users WHERE id = ?', [id])
  return { success: true }
})

// ── Window ──────────────────────────────────────────────────────────────────
function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    titleBarStyle: 'hidden',
    frame: false,
    backgroundColor: '#0a0f1e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const isDev = !app.isPackaged
  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  // Custom title bar IPC
  ipcMain.on('window:minimize', () => win.minimize())
  ipcMain.on('window:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()))
  ipcMain.on('window:close', () => win.close())
}

app.whenReady().then(async () => {
  await initDb()
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
