/**
 * SIAP APII Enterprise v3.2.0
 * Isolated Stateful Google Apps Script VM Runtime Mock (Node.js vm)
 * Used by scripts/dev-server.mjs and automated test suites.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DIST_GAS_PATH = path.resolve(__dirname, '..', '..', 'build', 'dist_Code.gs');

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function formatGasDate(dateInput, timeZone, pattern) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  const offsetHours = (!timeZone || /jakarta|gmt\+7|wib/i.test(String(timeZone))) ? 7 : 0;
  const shifted = new Date(date.getTime() + offsetHours * 3600 * 1000);

  const yyyy = String(shifted.getUTCFullYear());
  const yy = yyyy.slice(-2);
  const monthIdx = shifted.getUTCMonth();
  const MM = String(monthIdx + 1).padStart(2, '0');
  const MMMM = MONTHS_ID[monthIdx] || MM;
  const MMM = MMMM.slice(0, 3);
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  const HH = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');
  const SSS = String(shifted.getUTCMilliseconds()).padStart(3, '0');

  return String(pattern || 'dd-MM-yyyy HH:mm:ss').replace(
    /yyyy|yy|MMMM|MMM|MM|dd|HH|mm|ss|SSS/g,
    (tok) => {
      switch (tok) {
        case 'yyyy': return yyyy;
        case 'yy': return yy;
        case 'MMMM': return MMMM;
        case 'MMM': return MMM;
        case 'MM': return MM;
        case 'dd': return dd;
        case 'HH': return HH;
        case 'mm': return mm;
        case 'ss': return ss;
        case 'SSS': return SSS;
        default: return tok;
      }
    }
  );
}

/**
 * Create an isolated, stateful Google Apps Script runtime mock inside Node vm.
 * @param {string|{distCode?: string, distPath?: string, runSetup?: boolean, seedFixtures?: boolean}} [distCodeOrOptions]
 */
export function createGasVmRuntime(distCodeOrOptions) {
  let opts = {};
  if (typeof distCodeOrOptions === 'string') {
    opts = { distCode: distCodeOrOptions };
  } else if (distCodeOrOptions && typeof distCodeOrOptions === 'object') {
    opts = distCodeOrOptions;
  }

  const distPath = opts.distPath || DEFAULT_DIST_GAS_PATH;
  const distCode = opts.distCode !== undefined
    ? String(opts.distCode)
    : fs.readFileSync(distPath, 'utf8');
  const runSetup = opts.runSetup !== false;
  const seedFixtures = opts.seedFixtures === true;

  const sheetsMap = new Map();
  const scriptProps = new Map();
  if (opts.scriptProperties && typeof opts.scriptProperties === 'object') {
    for (const [k, v] of Object.entries(opts.scriptProperties)) {
      if (v !== undefined && v !== null) {
        scriptProps.set(k, String(v));
      }
    }
  }
  if (seedFixtures && !scriptProps.has('ALLOW_DEV_SEED')) {
    scriptProps.set('ALLOW_DEV_SEED', 'TRUE');
  }
  const cacheStore = new Map();
  const createCacheBucket = (prefix) => ({
    get: (key) => {
      const entry = cacheStore.get(`${prefix}:${key}`);
      if (!entry) return null;
      if (Date.now() > entry.exp) {
        cacheStore.delete(`${prefix}:${key}`);
        return null;
      }
      return entry.val;
    },
    put: (key, value, expirationInSeconds = 600) => {
      const ttlMs = Math.max(1, Number(expirationInSeconds) || 600) * 1000;
      cacheStore.set(`${prefix}:${key}`, { val: String(value ?? ''), exp: Date.now() + ttlMs });
    },
    remove: (key) => { cacheStore.delete(`${prefix}:${key}`); },
    getAll: (keys = []) => {
      const out = {};
      for (const k of keys) {
        const v = createCacheBucket(prefix).get(k);
        if (v !== null) out[k] = v;
      }
      return out;
    },
    putAll: (values = {}, expirationInSeconds = 600) => {
      const bucket = createCacheBucket(prefix);
      for (const [k, v] of Object.entries(values)) bucket.put(k, v, expirationInSeconds);
    },
    removeAll: (keys = []) => {
      for (const k of keys) cacheStore.delete(`${prefix}:${k}`);
    }
  });
  const CacheService = {
    getScriptCache: () => createCacheBucket('script'),
    getUserCache: () => createCacheBucket('user'),
    getDocumentCache: () => createCacheBucket('doc')
  };
  const logs = [];
  let lockDepth = 0;

  const driveFolders = new Map();
  const driveFiles = new Map();
  let idCounter = 1;
  const nextDriveId = (prefix) => `${prefix}-${Date.now().toString(36)}-${idCounter++}`;

  const DriveAccess = {
    ANYONE: 'ANYONE',
    ANYONE_WITH_LINK: 'ANYONE_WITH_LINK',
    DOMAIN: 'DOMAIN',
    DOMAIN_WITH_LINK: 'DOMAIN_WITH_LINK',
    PRIVATE: 'PRIVATE'
  };

  const DrivePermission = {
    VIEW: 'VIEW',
    EDIT: 'EDIT',
    COMMENT: 'COMMENT',
    OWNER: 'OWNER',
    NONE: 'NONE'
  };

  function makeIterator(items) {
    let idx = 0;
    return {
      hasNext: () => idx < items.length,
      next: () => items[idx++]
    };
  }

  function createMockFile(folderId, name, bytes, mimeType) {
    const fileId = nextDriveId('file');
    const now = new Date();
    const byteArr = Array.isArray(bytes)
      ? bytes.map((b) => (b < 0 ? b + 256 : b))
      : Array.from(Buffer.from(String(bytes || ''), 'utf8'));
    const record = {
      id: fileId,
      folderId,
      name: String(name || 'untitled'),
      mimeType: String(mimeType || 'application/octet-stream'),
      bytes: byteArr,
      size: byteArr.length,
      createdAt: now,
      updatedAt: now,
      trashed: false,
      trashedAt: null,
      access: DriveAccess.PRIVATE,
      permission: DrivePermission.NONE,
      sharingHistory: []
    };
    driveFiles.set(fileId, record);

    const api = {
      getId: () => record.id,
      getName: () => record.name,
      setName: (n) => { record.name = String(n); return api; },
      getMimeType: () => record.mimeType,
      getSize: () => record.size,
      getDateCreated: () => record.createdAt,
      getLastUpdated: () => record.updatedAt,
      getUrl: () => `http://localhost/local-drive/file/${record.id}`,
      getDownloadUrl: () => `http://localhost/local-drive/download/${record.id}`,
      getParents: () => {
        const parent = record.folderId ? driveFolders.get(record.folderId) : null;
        return makeIterator(parent ? [parent._api] : []);
      },
      setSharing: (accessType, permissionType) => {
        record.access = accessType;
        record.permission = permissionType;
        record.sharingHistory.push({
          access: accessType,
          permission: permissionType,
          at: new Date().toISOString()
        });
        return api;
      },
      getSharingAccess: () => record.access,
      getSharingPermission: () => record.permission,
      setTrashed: (flag) => {
        record.trashed = Boolean(flag);
        record.trashedAt = record.trashed ? new Date() : null;
        return api;
      },
      isTrashed: () => record.trashed,
      getBlob: () => ({
        getBytes: () => record.bytes.slice(),
        getDataAsString: () => Buffer.from(record.bytes).toString('utf8'),
        getContentType: () => record.mimeType,
        getName: () => record.name
      })
    };
    record._api = api;
    return api;
  }

  function createMockFolder(parentId, name) {
    const folderId = nextDriveId('fld');
    const record = {
      id: folderId,
      parentId: parentId || null,
      name: String(name || 'Folder'),
      createdAt: new Date(),
      trashed: false,
      access: DriveAccess.PRIVATE,
      permission: DrivePermission.NONE
    };
    driveFolders.set(folderId, record);

    const api = {
      getId: () => record.id,
      getName: () => record.name,
      getUrl: () => `http://localhost/local-drive/folder/${record.id}`,
      getParents: () => {
        const parent = record.parentId ? driveFolders.get(record.parentId) : null;
        return makeIterator(parent ? [parent._api] : []);
      },
      createFolder: (subName) => createMockFolder(record.id, subName),
      getFolders: () => {
        const children = [];
        for (const f of driveFolders.values()) {
          if (f.parentId === record.id && !f.trashed) children.push(f._api);
        }
        return makeIterator(children);
      },
      getFoldersByName: (subName) => {
        const matches = [];
        for (const f of driveFolders.values()) {
          if (f.parentId === record.id && !f.trashed && f.name === String(subName)) {
            matches.push(f._api);
          }
        }
        return makeIterator(matches);
      },
      createFile: (blobOrName, content, mimeType) => {
        if (blobOrName && typeof blobOrName.getBytes === 'function') {
          return createMockFile(
            record.id,
            blobOrName.getName(),
            blobOrName.getBytes(),
            blobOrName.getContentType()
          );
        }
        return createMockFile(record.id, blobOrName, content || '', mimeType || 'text/plain');
      },
      getFiles: () => {
        const items = [];
        for (const file of driveFiles.values()) {
          if (file.folderId === record.id && !file.trashed) items.push(file._api);
        }
        return makeIterator(items);
      },
      getFilesByName: (fileName) => {
        const items = [];
        for (const file of driveFiles.values()) {
          if (file.folderId === record.id && !file.trashed && file.name === String(fileName)) {
            items.push(file._api);
          }
        }
        return makeIterator(items);
      },
      setSharing: (accessType, permissionType) => {
        record.access = accessType;
        record.permission = permissionType;
        return api;
      },
      getSharingAccess: () => record.access,
      getSharingPermission: () => record.permission,
      setTrashed: (flag) => { record.trashed = Boolean(flag); return api; },
      isTrashed: () => record.trashed
    };
    record._api = api;
    return api;
  }

  const rootFolder = createMockFolder(null, 'MY_DRIVE_ROOT');

  const DriveApp = {
    Access: DriveAccess,
    Permission: DrivePermission,
    getRootFolder: () => rootFolder,
    createFolder: (name) => createMockFolder(rootFolder.getId(), name),
    getFolderById: (id) => {
      const found = driveFolders.get(id);
      if (!found) throw new Error(`Folder with ID "${id}" not found`);
      return found._api;
    },
    getFileById: (id) => {
      const found = driveFiles.get(id);
      if (!found) throw new Error(`File with ID "${id}" not found`);
      return found._api;
    },
    getFoldersByName: (name) => {
      const matches = [];
      for (const f of driveFolders.values()) {
        if (!f.trashed && f.name === String(name)) matches.push(f._api);
      }
      return makeIterator(matches);
    },
    getFiles: () => {
      const items = [];
      for (const file of driveFiles.values()) {
        if (!file.trashed) items.push(file._api);
      }
      return makeIterator(items);
    },
    getStorageUsed: () => {
      let total = 0;
      for (const file of driveFiles.values()) {
        if (!file.trashed) total += file.size || 0;
      }
      return total;
    },
    getStorageLimit: () => 15 * 1024 * 1024 * 1024
  };

  function createMockSheet(sheetName) {
    const rows = [];

    function makeRange(row, col, numRows = 1, numCols = 1) {
      if (row < 1 || col < 1) {
        throw new Error(`Invalid range coordinates (${row}, ${col}) on ${sheetName}`);
      }
      const rangeApi = {
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const rowData = rows[row - 1 + r] || [];
            const line = [];
            for (let c = 0; c < numCols; c++) {
              const val = rowData[col - 1 + c];
              line.push(val === undefined ? '' : val);
            }
            out.push(line);
          }
          return out;
        },
        getDisplayValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const rowData = rows[row - 1 + r] || [];
            const line = [];
            for (let c = 0; c < numCols; c++) {
              const val = rowData[col - 1 + c];
              if (val instanceof Date) {
                line.push(formatGasDate(val, 'Asia/Jakarta', 'dd-MM-yyyy HH:mm:ss'));
              } else if (val === null || val === undefined) {
                line.push('');
              } else {
                line.push(String(val));
              }
            }
            out.push(line);
          }
          return out;
        },
        getValue: () => rangeApi.getValues()[0]?.[0] ?? '',
        getDisplayValue: () => rangeApi.getDisplayValues()[0]?.[0] ?? '',
        setValues: (matrix) => {
          if (!Array.isArray(matrix) || matrix.length !== numRows) {
            throw new Error(`Range.setValues row count mismatch: expected ${numRows}, got ${Array.isArray(matrix) ? matrix.length : 0}`);
          }
          for (let r = 0; r < matrix.length; r++) {
            if (!Array.isArray(matrix[r]) || matrix[r].length !== numCols) {
              throw new Error(`Range.setValues col count mismatch at row ${r}: expected ${numCols}, got ${Array.isArray(matrix[r]) ? matrix[r].length : 0}`);
            }
            const rIdx = row - 1 + r;
            while (rows.length <= rIdx) rows.push([]);
            const targetRow = rows[rIdx];
            for (let c = 0; c < matrix[r].length; c++) {
              const cIdx = col - 1 + c;
              while (targetRow.length < cIdx) targetRow.push('');
              targetRow[cIdx] = matrix[r][c];
            }
          }
          return rangeApi;
        },
        setValue: (val) => rangeApi.setValues([[val]]),
        setBackground: () => rangeApi,
        setFontColor: () => rangeApi,
        setFontWeight: () => rangeApi,
        setHorizontalAlignment: () => rangeApi,
        setVerticalAlignment: () => rangeApi,
        setWrap: () => rangeApi,
        setNumberFormat: () => rangeApi
      };
      return rangeApi;
    }

    const sheetApi = {
      getName: () => sheetName,
      getLastRow: () => rows.length,
      getLastColumn: () => rows.reduce((max, r) => Math.max(max, r.length), 0),
      appendRow: (arr) => {
        rows.push(Array.isArray(arr) ? arr.slice() : []);
        return sheetApi;
      },
      getDataRange: () => {
        const lastRow = rows.length || 1;
        const lastCol = sheetApi.getLastColumn() || 1;
        return makeRange(1, 1, lastRow, lastCol);
      },
      getRange: (row, col, numRows, numCols) => makeRange(row, col, numRows || 1, numCols || 1),
      deleteRow: (rowIndex) => {
        if (rowIndex >= 1 && rowIndex <= rows.length) {
          rows.splice(rowIndex - 1, 1);
        }
      },
      setFrozenRows: () => sheetApi,
      clear: () => { rows.length = 0; },
      _dumpRows: () => rows
    };
    return sheetApi;
  }

  function addMockSheet(sheetName, rows = []) {
    const sheet = createMockSheet(sheetName);
    for (const row of rows) sheet.appendRow(row);
    sheetsMap.set(sheetName, sheet);
    return sheet;
  }

  const mockSpreadsheet = {
    getSheetByName: (name) => sheetsMap.get(name) || null,
    insertSheet: (name) => {
      const sheet = createMockSheet(name);
      sheetsMap.set(name, sheet);
      return sheet;
    },
    getSheets: () => Array.from(sheetsMap.values())
  };

  const SpreadsheetApp = {
    getActiveSpreadsheet: () => mockSpreadsheet,
    flush: () => { }
  };

  const LockService = {
    getScriptLock: () => ({
      waitLock: () => { lockDepth++; return true; },
      tryLock: () => { lockDepth++; return true; },
      hasLock: () => lockDepth > 0,
      releaseLock: () => { if (lockDepth > 0) lockDepth--; }
    })
  };

  const Utilities = {
    DigestAlgorithm: {
      SHA_256: 'sha256',
      SHA_512: 'sha512',
      MD5: 'md5'
    },
    Charset: {
      UTF_8: 'utf8',
      US_ASCII: 'ascii'
    },
    computeDigest: (algorithm, value) => {
      const algo = String(algorithm || 'sha256').toLowerCase().replace('_', '');
      const nodeAlgo = algo === 'sha512' ? 'sha512' : algo === 'md5' ? 'md5' : 'sha256';
      const buf = crypto.createHash(nodeAlgo).update(String(value ?? ''), 'utf8').digest();
      return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
    },
    getUuid: () => crypto.randomUUID(),
    formatDate: (date, timeZone, format) => formatGasDate(date, timeZone, format),
    base64Decode: (base64Str) => {
      const cleaned = String(base64Str || '').replace(/\s+/g, '');
      const buf = Buffer.from(cleaned, 'base64');
      return Array.from(buf, (b) => (b > 127 ? b - 256 : b));
    },
    base64Encode: (data) => {
      if (Array.isArray(data)) {
        return Buffer.from(data.map((b) => (b < 0 ? b + 256 : b))).toString('base64');
      }
      return Buffer.from(String(data || ''), 'utf8').toString('base64');
    },
    newBlob: (data, contentType, name) => {
      const bytes = Array.isArray(data)
        ? data.map((b) => (b < 0 ? b + 256 : b))
        : Array.from(Buffer.from(String(data || ''), 'utf8'));
      return {
        getBytes: () => bytes.slice(),
        getDataAsString: () => Buffer.from(bytes).toString('utf8'),
        getContentType: () => contentType || 'application/octet-stream',
        getName: () => name || 'blob'
      };
    }
  };

  const ContentService = {
    MimeType: {
      JSON: 'application/json; charset=utf-8',
      TEXT: 'text/plain; charset=utf-8',
      JAVASCRIPT: 'application/javascript; charset=utf-8',
      XML: 'application/xml; charset=utf-8'
    },
    createTextOutput: (content) => {
      let mime = 'text/plain; charset=utf-8';
      const text = content === undefined || content === null ? '' : String(content);
      const output = {
        setMimeType: (m) => { mime = m; return output; },
        getMimeType: () => mime,
        getContent: () => text
      };
      return output;
    }
  };

  const PropertiesService = {
    getScriptProperties: () => ({
      getProperty: (k) => (scriptProps.has(k) ? scriptProps.get(k) : null),
      setProperty: (k, v) => { scriptProps.set(k, String(v)); },
      deleteProperty: (k) => { scriptProps.delete(k); },
      getProperties: () => Object.fromEntries(scriptProps.entries())
    })
  };

  const Logger = {
    log: (msg) => {
      const entry = `[${new Date().toISOString()}] ${String(msg)}`;
      logs.push(entry);
      if (logs.length > 300) logs.shift();
    },
    getLog: () => logs.join('\n'),
    clear: () => { logs.length = 0; }
  };

  const Session = {
    getScriptTimeZone: () => 'Asia/Jakarta',
    getActiveUser: () => ({ getEmail: () => 'local-dev@apologetislamindonesia.org' })
  };

  const sandbox = {
    SpreadsheetApp,
    Utilities,
    LockService,
    ContentService,
    DriveApp,
    PropertiesService,
    CacheService,
    Logger,
    Session,
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    Intl
  };

  sandbox.SIAP_SYNTHETIC_RUNTIME = true;
  const context = vm.createContext(sandbox);
  vm.runInContext(distCode, context, { filename: 'build/dist_Code.gs' });

  let setupResult = null;
  if (runSetup && typeof context.setup === 'function') {
    setupResult = context.setup();
  }
  if (seedFixtures && typeof context.seedDevFixtures_ === 'function') {
    context.seedDevFixtures_();
  }

  function post(action, token = '', payload = {}) {
    const out = context.doPost({
      postData: {
        contents: JSON.stringify({ action, token, payload }),
        type: 'text/plain;charset=utf-8'
      }
    });
    const text = out && typeof out.getContent === 'function' ? out.getContent() : JSON.stringify(out);
    return JSON.parse(text);
  }

  function get(params = {}) {
    const out = context.doGet({ parameter: params });
    const text = out && typeof out.getContent === 'function' ? out.getContent() : JSON.stringify(out);
    return JSON.parse(text);
  }

  function createFetchShim() {
    return async function fetchShim(url, init = {}) {
      const parsed = new URL(String(url), 'http://localhost');
      const method = String((init && init.method) || 'GET').toUpperCase();
      let output;
      if (method === 'GET') {
        const params = Object.fromEntries(parsed.searchParams.entries());
        const multiParams = {};
        for (const [k, v] of parsed.searchParams.entries()) {
          if (!multiParams[k]) multiParams[k] = [];
          multiParams[k].push(v);
        }
        output = context.doGet({ parameter: params, parameters: multiParams });
      } else if (method === 'POST') {
        const rawBody = init && init.body !== undefined ? String(init.body) : '';
        output = context.doPost({
          parameter: Object.fromEntries(parsed.searchParams.entries()),
          postData: {
            contents: rawBody,
            length: rawBody.length,
            type: (init && init.headers && (init.headers['Content-Type'] || init.headers['content-type'])) || 'text/plain;charset=utf-8'
          }
        });
      } else {
        throw new Error(`Unsupported HTTP method in GAS fetch shim: ${method}`);
      }
      const bodyText = output && typeof output.getContent === 'function' ? output.getContent() : JSON.stringify(output);
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json; charset=utf-8' },
        text: async () => bodyText,
        json: async () => JSON.parse(bodyText)
      };
    };
  }

  return {
    context,
    sheetsMap,
    driveFiles,
    driveFolders,
    logs,
    setupResult,
    post,
    get,
    createFetchShim,
    addMockSheet
  };
}
