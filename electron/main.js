const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { spawn } = require('child_process')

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
      name TEXT,
      email TEXT,
      phone TEXT,
      account_number TEXT,
      bank_name TEXT,
      branch_name TEXT,
      ifsc_code TEXT,
      pin_code TEXT,
      address TEXT,
      fingerprint_template TEXT NOT NULL,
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

function dbAll(sql, params = []) {
  const stmt = db.prepare(sql)
  stmt.bind(params)
  const rows = []
  while (stmt.step()) rows.push(stmt.getAsObject())
  stmt.free()
  return rows
}

function dbRun(sql, params = []) {
  db.run(sql, params)
  persistDb()
}

// ── Fingerprint bridge (FpBridge.exe → MANTRA.MFS100.dll) ──────────────────
// FpBridge.exe is a compiled C# shim that calls the Mantra SDK directly.
// No HTTP service or additional installation required.

const BRIDGE_DIR = app.isPackaged
  ? path.join(process.resourcesPath, 'app.asar.unpacked', 'electron', 'bridge')
  : path.join(__dirname, 'bridge')
const BRIDGE_EXE = path.join(BRIDGE_DIR, 'FpBridge.exe')

const FP_SCAN_TIMEOUT_MS = 30000   // 30 s — user has this long to place finger

function runBridge(args, killAfterMs = 35000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(BRIDGE_EXE, args, {
      cwd: BRIDGE_DIR,           // DLLs must be in same dir as exe
      timeout: killAfterMs,
    })

    let stdout = ''
    let stderr = ''

    proc.stdout.on('data', (d) => { stdout += d.toString() })
    proc.stderr.on('data', (d) => { stderr += d.toString() })

    proc.on('close', (code) => {
      // The Mantra SDK uses \r (carriage return, no newline) for its quality
      // poll messages, so splitting by \n alone gives one giant line.
      // Split by both \r and \n, then search every token for our result.
      const tokens = stdout.split(/[\r\n]+/).map(l => l.trim()).filter(Boolean)

      const result = tokens.find(l =>
        l.startsWith('SUCCESS:') || l.startsWith('SCORE:') ||
        l.startsWith('INIT_ERROR:') || l.startsWith('CAPTURE_ERROR:') || l.startsWith('MATCH_ERROR:')
      )

      // Also try extracting SUCCESS:/SCORE: substring in case it is mid-token
      const inlineMatch = !result && stdout.match(/(SUCCESS:\d+:[A-Za-z0-9+/=]+|SCORE:\d+)/)
      const final = result || (inlineMatch && inlineMatch[1])

      if (final && (final.startsWith('SUCCESS:') || final.startsWith('SCORE:'))) {
        resolve(final)
      } else {
        const errMsg = result || stderr.trim() || `FpBridge exited with code ${code} (no result line found)`
        reject(new Error(errMsg))
      }
    })

    proc.on('error', (err) => {
      reject(new Error('Could not launch FpBridge.exe: ' + err.message))
    })
  })
}

async function fpCapture() {
  // stdout format: SUCCESS:<quality>:<iso_template_base64>
  const output = await runBridge(['capture', String(FP_SCAN_TIMEOUT_MS)], FP_SCAN_TIMEOUT_MS + 5000)
  const parts = output.split(':')
  if (parts[0] !== 'SUCCESS' || parts.length < 3) {
    throw new Error('Unexpected bridge output: ' + output)
  }
  const quality = parseInt(parts[1])
  const template = parts.slice(2).join(':')   // re-join in case base64 has colons
  return { success: true, template, quality }
}

// MATCH_THRESHOLD — Mantra iengine_ansi_iso scores vary by SDK version.
// Start low (40) so we can see real scores in logs, then tune upward.
const MATCH_THRESHOLD = 40

function sanitizeBase64(str) {
  // Strip anything that isn't a valid base64 character
  return (str || '').replace(/[^A-Za-z0-9+/=]/g, '')
}

async function fpMatch(template1, template2) {
  const t1 = sanitizeBase64(template1)
  const t2 = sanitizeBase64(template2)

  if (!t1 || !t2) throw new Error('Empty template passed to match')

  // Pass templates via stdin (one per line) — avoids Windows CLI arg mangling
  return new Promise((resolve, reject) => {
    const proc = spawn(BRIDGE_EXE, ['match'], {
      cwd: BRIDGE_DIR,
      timeout: 10000,
    })

    let stdout = ''
    let stderr = ''
    proc.stdout.on('data', d => { stdout += d.toString() })
    proc.stderr.on('data', d => { stderr += d.toString() })

    proc.on('close', () => {
      const line = stdout.split(/[\r\n]+/).map(l => l.trim()).find(l => l.startsWith('SCORE:'))
      if (line) {
        const score = parseInt(line.split(':')[1])
        resolve({ matched: score >= MATCH_THRESHOLD, score })
      } else {
        reject(new Error(stderr.trim() || 'No SCORE line: ' + stdout.slice(0, 100)))
      }
    })

    proc.on('error', err => reject(new Error('FpBridge match error: ' + err.message)))

    // Write both templates to stdin then close
    proc.stdin.write(t1 + '\n')
    proc.stdin.write(t2 + '\n')
    proc.stdin.end()
  })
}

async function fpIdentify(probeTemplate, galleryTemplates) {
  const probe = sanitizeBase64(probeTemplate)
  const galleries = galleryTemplates.map(sanitizeBase64)

  if (!probe) throw new Error('Empty probe template passed to identify')
  if (galleries.length === 0 || galleries.some((template) => !template)) {
    throw new Error('Invalid gallery templates passed to identify')
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(BRIDGE_EXE, ['identify'], {
      cwd: BRIDGE_DIR,
      timeout: Math.max(15000, galleries.length * 50 + 5000),
    })

    let stdout = ''
    let stderr = ''
    proc.stdout.on('data', d => { stdout += d.toString() })
    proc.stderr.on('data', d => { stderr += d.toString() })

    proc.on('close', (code) => {
      const line = stdout.split(/[\r\n]+/).map(l => l.trim()).find(l => l.startsWith('BEST:'))
      if (!line) {
        reject(new Error(stderr.trim() || `Identify bridge exited with code ${code}`))
        return
      }

      const [, indexText, scoreText, comparedText] = line.split(':')
      const index = Number.parseInt(indexText, 10)
      const score = Number.parseInt(scoreText, 10)
      const compared = Number.parseInt(comparedText, 10)
      if (!Number.isInteger(index) || index < 0 || index >= galleries.length || !Number.isFinite(score)) {
        reject(new Error('Invalid identify result: ' + line))
        return
      }

      resolve({ index, score, compared })
    })

    proc.on('error', err => reject(new Error('FpBridge identify error: ' + err.message)))
    proc.stdin.end([probe, ...galleries].join('\n') + '\n')
  })
}

// ── IPC Handlers ────────────────────────────────────────────────────────────

ipcMain.handle('fp:capture', async () => {
  console.log('[FP] Starting capture...')
  const result = await fpCapture()
  console.log(`[FP] Capture done — quality: ${result.quality}, template length: ${result.template?.length}`)
  console.log(`[FP] Template preview: ${result.template?.slice(0, 40)}...`)
  return result
})

ipcMain.handle('db:register', async (_e, userData) => {
  const { template, ...user } = userData
  const cleanTemplate = sanitizeBase64(template)
  if (!cleanTemplate) throw new Error('No valid fingerprint template to save')
  dbRun(
    `INSERT INTO users (name, email, phone, account_number, bank_name,
       branch_name, ifsc_code, pin_code, address, fingerprint_template)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.name, user.email, user.phone, user.account_number,
      user.bank_name, user.branch_name, user.ifsc_code,
      user.pin_code, user.address, cleanTemplate,
    ]
  )
  const rows = dbAll('SELECT last_insert_rowid() AS id')
  return { success: true, id: rows[0]?.id }
})

ipcMain.handle('db:verify', async (_e, capturedTemplate) => {
  const users = dbAll('SELECT * FROM users WHERE fingerprint_template IS NOT NULL')
  console.log(`[VERIFY] Comparing against ${users.length} stored fingerprint(s)`)

  if (users.length === 0) return { matched: false, user: null }

  const candidates = users
    .map((user) => ({ user, template: sanitizeBase64(user.fingerprint_template) }))
    .filter((candidate) => candidate.template)

  if (candidates.length === 0) throw new Error('No valid fingerprint templates are stored')

  const startedAt = Date.now()
  const result = await fpIdentify(capturedTemplate, candidates.map((candidate) => candidate.template))
  const elapsedMs = Date.now() - startedAt
  const bestUser = candidates[result.index].user
  const matched = result.score >= MATCH_THRESHOLD

  console.log(`[VERIFY] Batch compared ${result.compared}/${candidates.length} fingerprint(s) in ${elapsedMs} ms`)
  console.log(`[VERIFY] Best user "${bestUser.name}" — score: ${result.score}, threshold: ${MATCH_THRESHOLD}, matched: ${matched}`)

  if (matched) {
    const { fingerprint_template, ...safeUser } = bestUser
    return { matched: true, user: safeUser, score: result.score, elapsedMs }
  }

  return { matched: false, user: null, bestScore: result.score, elapsedMs }
})

// Debug: show raw template info for all stored users
ipcMain.handle('db:debug-templates', async () => {
  const users = dbAll('SELECT id, name, fingerprint_template FROM users')
  return users.map((u) => {
    const t = u.fingerprint_template || ''
    const isMock = Buffer.from(t, 'base64').toString().startsWith('MOCK')
    return {
      id: u.id,
      name: u.name,
      templateLength: t.length,
      isMock,
      preview: t.slice(0, 50),
    }
  })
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

  win.maximize()

  const isDev = !app.isPackaged
  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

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
