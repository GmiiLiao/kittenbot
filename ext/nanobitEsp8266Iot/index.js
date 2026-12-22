/* Nanobit ESP8266 IoT (WifiBrick) Extension v1.3.0 (Default Pins: TX=P15, RX=P16) */
const EXT_ID = 'nanobitEsp8266Iot';
const MPY_VER = 4;

const menuIconURI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">' +
      '<rect width="40" height="40" rx="8" fill="#0EA5E9"/>' +
      '<path d="M8 17a17 17 0 0 1 24 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M13 22a10 10 0 0 1 14 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="20" cy="28" r="3" fill="#fff"/>' +
    '</svg>'
  );

// Ultra-compact MicroPython helpers for Nano:bit (NRF51822, ~3.8 KB RAM, integer-only).
// Protocol: KittenBot ESP8266 WifiBrick WF serial protocol @ 115200 baud, default P15/P16.
const MPY_METHODS = {
  core: {
    deps: [],
    code: [
      `_wv=${MPY_VER};_tx=pin15;_rx=pin16`,
      "def _wc(c,e=0,cb=0,to=300):",
      " uart.init(115200,tx=_tx,rx=_rx);uart.write('\\r\\n');uart.write(c);sleep(20)",
      " if not e:uart.init(115200);return ''",
      " r=b'';t=0",
      " while t<to:",
      "  sleep(10);t+=1;q=uart.readline()",
      "  if q:r+=q",
      "  if r.endswith(b'\\n'):",
      "   try:",
      "    s=str(r,'utf8').strip().split(' ',4);r=b''",
      "    if len(s)>=4 and s[0]=='WF':",
      "     if e==1:uart.init(115200);return s[4] if int(s[2])>0 and len(s)>4 else s[3]",
      "     if s[1]=='3' and int(s[3])==cb:uart.init(115200);return s[4].split(' ',1)[-1] if len(s)>4 else ''",
      "   except:r=b''",
      " uart.init(115200);return ''"
    ]
  },
  mqtt: {
    deps: ['core'],
    code: [
      "def _wm(h,p,c,u='',w=''):_wc(('WF 15 5 15 %s %s %s %s %s\\n'%(h,c,p,u,w)) if (u and w) else ('WF 15 3 15 %s %s %s\\n'%(h,c,p)))"
    ]
  },
  evt: {
    deps: ['core'],
    code: [
      "_lm='';_cb={}",
      "def _wp():",
      " global _lm",
      " for t,f in _cb.items():",
      "  v=_wc('WF 17 1 17 %s\\n'%t,2,17,40)",
      "  if v and v!='None':",
      "   try:_lm=int(v)",
      "   except:_lm=v",
      "   f()"
    ]
  },
  ntp: {
    deps: ['core'],
    code: [
      "def _wn(f='hh'):",
      " try:v=int(_wc('WF 7\\n',1))",
      " except:return -1",
      " return v%86400//3600 if f=='hh' else (v%3600//60 if f=='mm' else (v%60 if f=='ss' else v))"
    ]
  }
};
const MPY_ORDER = Object.keys(MPY_METHODS);

function buildMpyHelper(usedSet) {
  const active = new Set();
  const add = (k) => {
    if (active.has(k) || !MPY_METHODS[k]) return;
    active.add(k);
    (MPY_METHODS[k].deps || []).forEach(add);
  };
  usedSet.forEach(add);
  const lines = [];
  for (const k of MPY_ORDER) {
    if (active.has(k)) lines.push(...MPY_METHODS[k].code);
  }
  return lines.join('\n');
}
const MPY_HELPER_DEF = buildMpyHelper(new Set(MPY_ORDER));

class NanobitEsp8266IotExtension {
  constructor(runtime) {
    this.runtime = runtime;
    this.EXTENSION_ID = EXT_ID;
    this._hookedGens = new WeakSet();
    this._wrappedFinish = new WeakSet();
    this._usedByDefs = new WeakMap();
    this._replReady = false;
    this._setupGeneratorHooks();
  }

  noop() {}

  _syncCategoryMasterExt(rt) {
    if (!rt || !rt._blockInfo) return;
    const list = typeof rt._blockInfo.values === 'function'
      ? Array.from(rt._blockInfo.values())
      : (Array.isArray(rt._blockInfo) ? rt._blockInfo : []);
    for (const bi of list) {
      if (bi && bi.id === EXT_ID && !bi.masterExt) {
        bi.masterExt = 'nanobit@kext';
      }
    }
  }

  _restoreBlockColors() {
    try {
      if (typeof window === 'undefined' || !window.ws || typeof window.ws.getAllBlocks !== 'function') return;
      const blocks = window.ws.getAllBlocks();
      for (const b of blocks) {
        if (b && b.type && b.type.startsWith(EXT_ID + '_') && b.svgPath_) {
          const curFill = b.svgPath_.getAttribute('fill') || '';
          if (curFill.includes('url(#')) {
            b.svgPath_.setAttribute('fill', b.colour_ || '#0EA5E9');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#0369A1');
            b.svgPath_.setAttribute('fill-opacity', '1');
            b.oldTertiary_ = null;
          }
        }
      }
    } catch (e) {}
  }

  _setupGeneratorHooks() {
    const tryHookAll = () => {
      const rts = [
        this.runtime,
        typeof window !== 'undefined' && window.vm && window.vm.runtime
      ].filter(Boolean);
      for (const rt of rts) {
        this._syncCategoryMasterExt(rt);
        const pe = rt.peripheralExtensions || {};
        Object.keys(pe).forEach((k) => {
          const ext = pe[k];
          if (ext && ext.gen) this._registerOnGenerator(ext.gen);
        });
      }
      this._restoreBlockColors();
    };
    tryHookAll();
    if (this.runtime && this.runtime.on) {
      this.runtime.on('HARDWARE_ADDED', () => setTimeout(tryHookAll, 50));
      this.runtime.on('PROJECT_START', () => tryHookAll());
    }
    this._hookTimer = setInterval(tryHookAll, 600);
  }

  _pyQuote(v) {
    return JSON.stringify(String(v === undefined || v === null ? '' : v));
  }

  _isInvalid(v) {
    if (v === undefined || v === null) return true;
    const s = String(v).trim();
    return !s || s === 'undefined' || s === '(undefined)' || s === 'null' || s === '(null)';
  }

  _readMenuVal(tb) {
    if (!tb) return null;
    try {
      if (tb.inputList) {
        for (const inp of tb.inputList) {
          for (const f of (inp.fieldRow || [])) {
            if (f && (f.menuGenerator_ || typeof f.getOptions === 'function' || f.name)) {
              const v = typeof f.getValue === 'function' ? f.getValue() : f.value_;
              if (!this._isInvalid(v)) return v;
            }
          }
        }
      }
    } catch (e) {}
    return null;
  }

  _getPinArg(gen, block, name, defVal) {
    let raw = null;
    if (block && block.getField && block.getField(name)) {
      raw = block.getFieldValue(name);
    } else if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (tb && tb.type && tb.type.includes('_menu_')) raw = this._readMenuVal(tb);
    }
    if (this._isInvalid(raw) && gen && gen.valueToCode && block) {
      raw = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
    }
    const s = String(raw || '').replace(/^['"]|['"]$/g, '').trim();
    return /^pin\d+$/.test(s) ? s : defVal;
  }

  _getStrArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) {
      const fv = block.getFieldValue(name);
      if (!this._isInvalid(fv)) return this._pyQuote(fv);
    }
    if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (!tb) return this._pyQuote(defVal);
      if (tb.type === 'text' && typeof tb.getFieldValue === 'function') {
        const tv = tb.getFieldValue('TEXT');
        return this._pyQuote(tv === undefined || tv === null ? defVal : tv);
      }
      if (tb.type && tb.type.includes('_menu_')) {
        const mv = this._readMenuVal(tb);
        if (!this._isInvalid(mv)) return this._pyQuote(mv);
      }
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (!this._isInvalid(v)) return v;
    }
    return this._pyQuote(defVal);
  }

  _getNumArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) {
      const fv = block.getFieldValue(name);
      if (!this._isInvalid(fv)) return String(fv).replace(/^['"]|['"]$/g, '');
    }
    if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (tb && tb.type === 'math_number' && typeof tb.getFieldValue === 'function') {
        const nv = tb.getFieldValue('NUM');
        if (!this._isInvalid(nv)) return String(nv);
      }
      if (tb && tb.type && tb.type.includes('_menu_')) {
        const mv = this._readMenuVal(tb);
        if (!this._isInvalid(mv)) return String(mv);
      }
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (!this._isInvalid(v)) return v;
    }
    return String(defVal);
  }

  _ensureGenDefs(gen, usedMethods) {
    if (!gen.definitions_) gen.definitions_ = {};
    let used = this._usedByDefs.get(gen.definitions_);
    if (!used) {
      used = new Set();
      this._usedByDefs.set(gen.definitions_, used);
    }
    (usedMethods || []).forEach((m) => used.add(m));
    gen.definitions_['import_microbit'] = 'from microbit import *';
    gen.definitions_['kb_nb_iot_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    if (typeof gen.finish === 'function' && !this._wrappedFinish.has(gen)) {
      this._wrappedFinish.add(gen);
      const origFinish = gen.finish.bind(gen);
      gen.finish = (code) => {
        const hasTopicHat = !!(gen.definitions_ && Object.keys(gen.definitions_).some((k) => k.startsWith('kb_nb_iot_cb_')));
        let out = origFinish(code);
        if (hasTopicHat && typeof out === 'string' && !/^[ \t]*_wp\(\)/m.test(out)) {
          if (/^[ \t]*while\s+True\s*:/m.test(out)) {
            out = out.replace(/(^[ \t]*)while\s+True\s*:[ \t]*\n/m, (m, ind) => `${m}${ind}  _wp()\n`);
          } else {
            out = out.replace(/\s*$/, '\nwhile True:\n  _wp()\n');
          }
        }
        return out;
      };
    }

    const menus = ['PIN_LIST', 'REST_HEADER_LIST', 'REST_METHOD_LIST', 'NTP_LIST'];
    menus.forEach((m) => {
      if (gen.registerBlock) {
        gen.registerBlock(`${EXT_ID}_menu_${m}`, (g, block) => {
          const targetBlock = (block && block.type) ? block : g;
          const mv = this._readMenuVal(targetBlock);
          return [mv !== null ? String(mv) : '', gen.ORDER_ATOMIC || 0];
        });
      }
    });

    const regCmd = (opcode, methods, fn) => {
      gen.registerBlock(`${EXT_ID}_${opcode}`, (g, block) => {
        const targetGen = (g && g.definitions_) ? g : gen;
        const targetBlock = (block && block.type) ? block : g;
        this._ensureGenDefs(targetGen, methods);
        return fn(targetGen, targetBlock) + '\n';
      });
    };

    const regRep = (opcode, methods, fn) => {
      gen.registerBlock(`${EXT_ID}_${opcode}`, (g, block) => {
        const targetGen = (g && g.definitions_) ? g : gen;
        const targetBlock = (block && block.type) ? block : g;
        this._ensureGenDefs(targetGen, methods);
        return [fn(targetGen, targetBlock), targetGen.ORDER_FUNCTION_CALL || 2.2];
      });
    };

    regCmd('iotInit', ['core'], (g, b) => {
      const tx = this._getPinArg(g, b, 'TX', 'pin15');
      const rx = this._getPinArg(g, b, 'RX', 'pin16');
      return `_tx=${tx};_rx=${rx}`;
    });

    regCmd('iotJoinAp', ['core'], (g, b) => {
      const ssid = this._getStrArg(g, b, 'SSID', 'router');
      const pw = this._getStrArg(g, b, 'PW', 'password');
      return `_wc('WF 52 2 0 %s %s\\n'%(${ssid},${pw}))`;
    });

    regRep('iotGetIp', ['core'], () => `_wc('WF 1 0 1\\n',2,1)`);

    regCmd('iotMqttConnect', ['mqtt'], (g, b) => {
      const host = this._getStrArg(g, b, 'HOST', 'iot.kittenbot.cn');
      const port = this._getNumArg(g, b, 'PORT', '1883');
      const cid = this._getStrArg(g, b, 'CID', 'nanobit01');
      const user = this._getStrArg(g, b, 'USER', '');
      const pw = this._getStrArg(g, b, 'PW', '');
      return `_wm(${host},${port},${cid},${user},${pw})`;
    });

    regCmd('iotMqttSub', ['core'], (g, b) => {
      const topic = this._getStrArg(g, b, 'TOPIC', '/topic');
      return `_wc('WF 12 2 0 %s\\n'%(${topic}))`;
    });

    regCmd('iotMqttPub', ['core'], (g, b) => {
      const topic = this._getStrArg(g, b, 'TOPIC', '/topic');
      const data = this._getStrArg(g, b, 'DATA', 'hello');
      return `_wc('WF 11 4 11 1 0 %s %s\\n'%(${topic},${data}))`;
    });

    regRep('iotMqttRead', ['core'], (g, b) => {
      const topic = this._getStrArg(g, b, 'TOPIC', '/topic');
      return `_wc('WF 17 1 17 %s\\n'%(${topic}),2,17)`;
    });

    gen.registerBlock(`${EXT_ID}_iotOnTopic`, (g, block) => {
      const targetGen = (g && g.definitions_) ? g : gen;
      const targetBlock = (block && block.type) ? block : g;
      this._ensureGenDefs(targetGen, ['evt']);
      const topic = this._getStrArg(targetGen, targetBlock, 'TOPIC', '/topic');
      const indent = targetGen.INDENT || '  ';
      const nextBlock = targetBlock && targetBlock.nextConnection && targetBlock.nextConnection.targetBlock();
      let body = (nextBlock && typeof targetGen.blockToCode === 'function')
        ? targetGen.blockToCode(nextBlock)
        : '';
      if (!body || !String(body).trim()) body = 'pass\n';
      const globalsLine = (typeof targetGen.getVarGlobals === 'function') ? String(targetGen.getVarGlobals() || '').trim() : '';
      if (globalsLine) body = globalsLine + '\n' + body;
      const indented = (typeof targetGen.prefixLines === 'function')
        ? targetGen.prefixLines(body, indent)
        : body.split('\n').map((l) => (l ? indent + l : '')).join('\n');
      let idx = 1;
      while (targetGen.definitions_[`kb_nb_iot_cb_${idx}`]) idx++;
      const fnName = `_iot_cb_${idx}`;
      targetGen.definitions_[`kb_nb_iot_cb_${idx}`] = `def ${fnName}():\n${indented.replace(/\n$/, '')}\n_cb[${topic}]=${fnName}`;
      return null;
    });

    regRep('iotEventMsg', ['evt'], () => `_lm`);

    regRep('iotMqttStat', ['core'], () => `_wc('WF 16 0\\n',1)`);

    regCmd('iotRestHost', ['core'], (g, b) => {
      const url = this._getStrArg(g, b, 'URL', 'api.thingspeak.com');
      const port = this._getNumArg(g, b, 'PORT', '80');
      return `_wc('WF 20 3 20 %s %s 0\\n'%(${url},${port}),1)`;
    });

    regCmd('iotRestHead', ['core'], (g, b) => {
      const hdr = this._getNumArg(g, b, 'HEADER', '0');
      const val = this._getStrArg(g, b, 'VALUE', '');
      return `_wc('WF 22 2 0 %d %s\\n'%(${hdr},${val}))`;
    });

    regRep('iotRestReq', ['core'], (g, b) => {
      const method = this._getStrArg(g, b, 'METHOD', 'GET');
      const api = this._getStrArg(g, b, 'API', '/update?api_key=xxx&field1=1');
      return `_wc('WF 21 2 0 %s %s\\n'%(${method},${api}),1)`;
    });

    regRep('iotNtpTime', ['ntp'], (g, b) => {
      const fmt = this._getStrArg(g, b, 'FMT', 'hh');
      return `_wn(${fmt})`;
    });
  }

  _getConnectedBoard() {
    const rts = [
      this.runtime,
      typeof window !== 'undefined' && window.vm && window.vm.runtime
    ].filter(Boolean);
    for (const rt of rts) {
      const stores = [
        rt.peripheralExtensions,
        rt._peripheralExtensions,
        rt.peripherals,
        rt._peripherals
      ].filter(Boolean);
      for (const store of stores) {
        const keys = typeof store === 'object' ? Object.keys(store) : [];
        for (const k of ['nanobit@kext', 'nanobit', ...keys]) {
          const ext = store && store[k];
          if (!ext || ext === this) continue;
          if (ext.io && ext.io.connected && ext.repl) return ext;
          if (typeof ext.micropyExecLine === 'function') {
            const online = ext.isHardwareOnline !== false;
            const connected = !ext.comm || !ext.comm.isConnected || ext.comm.isConnected();
            if (online && connected) return ext;
          }
        }
      }
    }
    return null;
  }

  async _execRepl(pyLine, isReporter = false, timeout = 6500) {
    const board = this._getConnectedBoard();
    if (!board) return isReporter ? '' : undefined;
    try {
      if (board.repl) {
        const check = await board.repl.execLine(`print('$tmp=', globals().get('_wv', 0)==${MPY_VER})\r\n`, 1500);
        if (!check || !String(check).includes('True')) {
          const setup = 'from microbit import *\n' + MPY_HELPER_DEF + '\r\n';
          if (board.repl.exec_raw) await board.repl.exec_raw(setup);
          else await board.repl.execLine(setup, 4000);
        }
        if (isReporter) {
          const out = await board.repl.execLine(`print('$tmp=', ${pyLine})\r\n`, timeout);
          if (typeof out === 'string' && out.includes('$tmp=')) {
            return out.split('$tmp=')[1].split(/[\r\n]/)[0].trim();
          }
          if (board.processMPYResult) return board.processMPYResult(out, pyLine);
          return out || '';
        }
        await board.repl.execLine(`${pyLine}\r\n`, timeout);
        return;
      }
      if (typeof board.micropyExecLine === 'function') {
        if (!this._replReady && typeof board.micropyExec === 'function') {
          await board.micropyExec('from microbit import *\n' + MPY_HELPER_DEF + '\r\n');
          this._replReady = true;
        }
        if (isReporter) return await board.micropyExecLine(`print('$tmp=', ${pyLine})`, true, timeout);
        await board.micropyExecLine(pyLine, false, timeout);
      }
    } catch (e) {
      console.warn('[nanobitEsp8266Iot REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: 'NanoBit ESP8266 IoT',
      masterExt: 'nanobit@kext',
      color1: '#0EA5E9',
      color2: '#0284C7',
      color3: '#0369A1',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. ESP8266 IoT 初始化與 Wi-Fi (預設 P15/P16)' },
        {
          opcode: 'iotInit',
          blockType: 'command',
          text: 'ESP8266 初始化 TX[TX] RX[RX]',
          arguments: {
            TX: { type: 'string', menu: 'PIN_LIST', defaultValue: 'pin15' },
            RX: { type: 'string', menu: 'PIN_LIST', defaultValue: 'pin16' }
          }
        },
        {
          opcode: 'iotJoinAp',
          blockType: 'command',
          text: 'ESP8266 連接 Wi-Fi 名稱[SSID] 密碼[PW]',
          arguments: {
            SSID: { type: 'string', defaultValue: 'router' },
            PW: { type: 'string', defaultValue: 'password' }
          }
        },
        {
          opcode: 'iotGetIp',
          blockType: 'reporter',
          text: 'ESP8266 取得 IP 位址',
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. MQTT 物聯網通訊' },
        {
          opcode: 'iotMqttConnect',
          blockType: 'command',
          text: 'ESP8266 連接 MQTT 伺服器[HOST] 埠[PORT] ID[CID] 帳號[USER] 密碼[PW]',
          arguments: {
            HOST: { type: 'string', defaultValue: 'iot.kittenbot.cn' },
            PORT: { type: 'number', defaultValue: 1883 },
            CID: { type: 'string', defaultValue: 'nanobit01' },
            USER: { type: 'string', defaultValue: '' },
            PW: { type: 'string', defaultValue: '' }
          }
        },
        {
          opcode: 'iotMqttSub',
          blockType: 'command',
          text: 'ESP8266 訂閱 MQTT 主題[TOPIC]',
          arguments: {
            TOPIC: { type: 'string', defaultValue: '/topic' }
          }
        },
        {
          opcode: 'iotMqttPub',
          blockType: 'command',
          text: 'ESP8266 發布 MQTT 主題[TOPIC] 訊息[DATA]',
          arguments: {
            TOPIC: { type: 'string', defaultValue: '/topic' },
            DATA: { type: 'string', defaultValue: 'hello' }
          }
        },
        {
          opcode: 'iotMqttRead',
          blockType: 'reporter',
          text: 'ESP8266 讀取 MQTT 主題[TOPIC] 訊息',
          arguments: {
            TOPIC: { type: 'string', defaultValue: '/topic' }
          }
        },
        {
          opcode: 'iotOnTopic',
          blockType: 'hat',
          isEdgeActivated: false,
          text: 'ESP8266 MQTT 收到主題[TOPIC]',
          arguments: {
            TOPIC: { type: 'string', defaultValue: '/topic' }
          }
        },
        {
          opcode: 'iotEventMsg',
          blockType: 'reporter',
          text: 'ESP8266 事件收到的 MQTT 訊息'
        },
        {
          opcode: 'iotMqttStat',
          blockType: 'reporter',
          text: 'ESP8266 MQTT 連線狀態',
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. HTTP REST API 與 NTP 網路時間' },
        {
          opcode: 'iotRestHost',
          blockType: 'command',
          text: 'ESP8266 REST 伺服器[URL] 埠[PORT]',
          arguments: {
            URL: { type: 'string', defaultValue: 'api.thingspeak.com' },
            PORT: { type: 'number', defaultValue: 80 }
          }
        },
        {
          opcode: 'iotRestHead',
          blockType: 'command',
          text: 'ESP8266 REST 標頭[HEADER] 值[VALUE]',
          arguments: {
            HEADER: { type: 'string', menu: 'REST_HEADER_LIST', defaultValue: '0' },
            VALUE: { type: 'string', defaultValue: '' }
          }
        },
        {
          opcode: 'iotRestReq',
          blockType: 'reporter',
          text: 'ESP8266 REST 請求[METHOD] 路徑[API]',
          arguments: {
            METHOD: { type: 'string', menu: 'REST_METHOD_LIST', defaultValue: 'GET' },
            API: { type: 'string', defaultValue: '/update?api_key=xxx&field1=1' }
          }
        },
        {
          opcode: 'iotNtpTime',
          blockType: 'reporter',
          text: 'ESP8266 取得 NTP 時間[FMT]',
          arguments: {
            FMT: { type: 'string', menu: 'NTP_LIST', defaultValue: 'hh' }
          }
        }
      ],
      menus: {
        PIN_LIST: {
          acceptReporters: false,
          items: [
            { text: 'P15 (預設 TX)', value: 'pin15' },
            { text: 'P16 (預設 RX)', value: 'pin16' },
            { text: 'P0', value: 'pin0' },
            { text: 'P1', value: 'pin1' },
            { text: 'P2', value: 'pin2' },
            { text: 'P8', value: 'pin8' },
            { text: 'P12', value: 'pin12' },
            { text: 'P13', value: 'pin13' },
            { text: 'P14', value: 'pin14' }
          ]
        },
        REST_HEADER_LIST: {
          acceptReporters: false,
          items: [
            { text: 'Header (0)', value: '0' },
            { text: 'Content-Type (1)', value: '1' },
            { text: 'User-Agent (2)', value: '2' }
          ]
        },
        REST_METHOD_LIST: {
          acceptReporters: false,
          items: ['GET', 'POST', 'PUT', 'DELETE']
        },
        NTP_LIST: {
          acceptReporters: false,
          items: [
            { text: '時 (hh)', value: 'hh' },
            { text: '分 (mm)', value: 'mm' },
            { text: '秒 (ss)', value: 'ss' },
            { text: 'Unix 時間戳 (1970s)', value: '1970s' }
          ]
        }
      }
    };
  }

  iotInit(args) {
    const tx = /^pin\d+$/.test(String((args && args.TX) || '')) ? args.TX : 'pin15';
    const rx = /^pin\d+$/.test(String((args && args.RX) || '')) ? args.RX : 'pin16';
    return this._execRepl(`_tx=${tx};_rx=${rx}`, false, 2000);
  }
  iotJoinAp(args) {
    const ssid = this._pyQuote((args && args.SSID) || 'router');
    const pw = this._pyQuote((args && args.PW) || 'password');
    return this._execRepl(`_wc('WF 52 2 0 %s %s\\n'%(${ssid},${pw}))`, false, 5000);
  }
  iotGetIp() {
    return this._execRepl(`_wc('WF 1 0 1\\n',2,1)`, true, 6500);
  }
  iotMqttConnect(args) {
    const host = this._pyQuote((args && args.HOST) || 'iot.kittenbot.cn');
    const port = Number((args && args.PORT) || 1883);
    const cid = this._pyQuote((args && args.CID) || 'nanobit01');
    const user = this._pyQuote((args && args.USER) || '');
    const pw = this._pyQuote((args && args.PW) || '');
    return this._execRepl(`_wm(${host},${port},${cid},${user},${pw})`, false, 5000);
  }
  iotMqttSub(args) {
    const topic = this._pyQuote((args && args.TOPIC) || '/topic');
    return this._execRepl(`_wc('WF 12 2 0 %s\\n'%(${topic}))`, false, 4000);
  }
  iotMqttPub(args) {
    const topic = this._pyQuote((args && args.TOPIC) || '/topic');
    const data = this._pyQuote((args && args.DATA) || 'hello');
    return this._execRepl(`_wc('WF 11 4 11 1 0 %s %s\\n'%(${topic},${data}))`, false, 4000);
  }
  iotMqttRead(args) {
    const topic = this._pyQuote((args && args.TOPIC) || '/topic');
    return this._execRepl(`_wc('WF 17 1 17 %s\\n'%(${topic}),2,17)`, true, 6500);
  }
  iotOnTopic() {
    return true;
  }
  iotEventMsg() {
    return this._execRepl(`_lm`, true, 2500);
  }
  iotMqttStat() {
    return this._execRepl(`_wc('WF 16 0\\n',1)`, true, 6500);
  }
  iotRestHost(args) {
    const url = this._pyQuote((args && args.URL) || 'api.thingspeak.com');
    const port = Number((args && args.PORT) || 80);
    return this._execRepl(`_wc('WF 20 3 20 %s %s 0\\n'%(${url},${port}),1)`, false, 6500);
  }
  iotRestHead(args) {
    const hdr = Number((args && args.HEADER) || 0);
    const val = this._pyQuote((args && args.VALUE) || '');
    return this._execRepl(`_wc('WF 22 2 0 %d %s\\n'%(${hdr},${val}))`, false, 4000);
  }
  iotRestReq(args) {
    const method = this._pyQuote((args && args.METHOD) || 'GET');
    const api = this._pyQuote((args && args.API) || '/');
    return this._execRepl(`_wc('WF 21 2 0 %s %s\\n'%(${method},${api}),1)`, true, 6500);
  }
  iotNtpTime(args) {
    const fmt = this._pyQuote((args && args.FMT) || 'hh');
    return this._execRepl(`_wn(${fmt})`, true, 6500);
  }
}

module.exports = NanobitEsp8266IotExtension;