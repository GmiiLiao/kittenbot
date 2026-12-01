/* Nanobit I2C PCA9685 16-Channel Servo & PWM Extension v1.0.0 */
const EXT_ID = 'nanobitPca9685';

const menuIconURI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">' +
      '<rect width="40" height="40" rx="8" fill="#F59E0B"/>' +
      '<circle cx="20" cy="17" r="9" fill="none" stroke="#fff" stroke-width="3"/>' +
      '<circle cx="20" cy="17" r="3" fill="#fff"/>' +
      '<rect x="7" y="30" width="4" height="5" rx="1" fill="#fff"/>' +
      '<rect x="14" y="30" width="4" height="5" rx="1" fill="#fff"/>' +
      '<rect x="22" y="30" width="4" height="5" rx="1" fill="#fff"/>' +
      '<rect x="29" y="30" width="4" height="5" rx="1" fill="#fff"/>' +
    '</svg>'
  );

// Ultra-compact MicroPython helpers tuned for Nano:bit (NRF51822, ~3.8 KB RAM).
// Auto-detects both normal (SCL=P19, SDA=P20) and swapped (SCL=P20, SDA=P19) I2C wiring.
const MPY_METHODS = {
  core: {
    deps: [],
    code: [
      "_p=None;_a=64",
      "def _pi(a=64,f=50):",
      " global _p,_a;_a=a;c,d=Pin.board.I2C_SCL,Pin.board.I2C_SDA;_p=I2C(0,scl=c,sda=d)",
      " try:_p.writeto(a,b'\\0\\0')",
      " except:_p=I2C(0,scl=d,sda=c);_p.writeto(a,b'\\0\\0')",
      " _p.writeto(a,b'\\1\\4');_p.writeto(a,b'\\0\\x11');_p.writeto(a,bytes((254,max(3,min(255,6103//int(f)-1)))));_p.writeto(a,b'\\0\\x21');time.sleep_ms(5);_p.writeto(a,b'\\0\\xa1')",
      "def _pw(c,o,f):",
      " if not _p:_pi(_a)",
      " _p.writeto(_a,bytes((6+4*int(c),int(o)&255,int(o)>>8,int(f)&255,int(f)>>8)))"
    ]
  },
  freq: {
    deps: ['core'],
    code: [
      "def _pf(f):",
      " if not _p:_pi(_a,f);return",
      " _p.writeto(_a,b'\\0\\x11');_p.writeto(_a,bytes((254,max(3,min(255,6103//int(f)-1)))));_p.writeto(_a,b'\\0\\x21');time.sleep_ms(5);_p.writeto(_a,b'\\0\\xa1')"
    ]
  },
  motor: {
    deps: ['core'],
    code: [
      "def _pm(a,b,s):",
      " v=int(min(100,abs(s))*4095//100)",
      " if s>=0:_pw(a,0,v);_pw(b,0,0)",
      " else:_pw(a,0,0);_pw(b,0,v)"
    ]
  },
  stop_all: {
    deps: ['core'],
    code: [
      "def _pa():",
      " if not _p:_pi(_a)",
      " _p.writeto(_a,b'\\xfa\\0\\0\\0\\x10')"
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

function isNumLit(expr) {
  return /^-?\d+(\.\d+)?$/.test(String(expr).trim());
}

class NanobitPca9685Extension {
  constructor(runtime) {
    this.runtime = runtime;
    this.EXTENSION_ID = EXT_ID;
    this._hookedGens = new WeakSet();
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
            b.svgPath_.setAttribute('fill', b.colour_ || '#F59E0B');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#B45309');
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
          if (ext && ext.gen) {
            this._registerOnGenerator(ext.gen);
          }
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

  _getArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) {
      return block.getFieldValue(name);
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return defVal;
  }

  _cleanStr(val, defVal) {
    if (val === undefined || val === null || val === '') return defVal;
    return String(val).replace(/^['"]|['"]$/g, '');
  }

  _ensureGenDefs(gen, usedMethods) {
    if (!gen.definitions_) gen.definitions_ = {};
    let used = this._usedByDefs.get(gen.definitions_);
    if (!used) {
      used = new Set();
      this._usedByDefs.set(gen.definitions_, used);
    }
    if (Array.isArray(usedMethods)) {
      for (const m of usedMethods) used.add(m);
    } else if (typeof usedMethods === 'string') {
      used.add(usedMethods);
    }
    gen.definitions_['import_time'] = 'import time';
    gen.definitions_['import_nb_i2c'] = 'from machine import Pin,I2C';
    gen.definitions_['kb_nb_pca_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['PCA_ADDR', 'PCA_CH'];
    menus.forEach((m) => {
      if (gen.registerBlock && gen.dropdownToCode) {
        gen.registerBlock(`${EXT_ID}_menu_${m}`, gen.dropdownToCode.bind(gen));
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

    regCmd('pcaInit', ['core'], (g, b) => {
      const addr = this._cleanStr(this._getArg(g, b, 'ADDR', '64'), '64');
      const freq = this._getArg(g, b, 'FREQ', '50');
      return `_pi(${addr},${freq})`;
    });

    regCmd('pcaSetFreq', ['freq'], (g, b) => {
      const freq = this._getArg(g, b, 'FREQ', '50');
      return `_pf(${freq})`;
    });

    regCmd('pcaServo180', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const deg = this._getArg(g, b, 'DEG', '90');
      if (isNumLit(deg)) {
        const d = Math.max(0, Math.min(180, Number(deg)));
        const tk = 102 + Math.floor((d * 410) / 180);
        return `_pw(${ch},0,${tk})`;
      }
      return `_pw(${ch},0,102+int(max(0,min(180,${deg}))*410//180))`;
    });

    regCmd('pcaServo270', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const deg = this._getArg(g, b, 'DEG', '135');
      if (isNumLit(deg)) {
        const d = Math.max(0, Math.min(270, Number(deg)));
        const tk = 102 + Math.floor((d * 410) / 270);
        return `_pw(${ch},0,${tk})`;
      }
      return `_pw(${ch},0,102+int(max(0,min(270,${deg}))*410//270))`;
    });

    regCmd('pcaServo360', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const spd = this._getArg(g, b, 'SPEED', '0');
      if (isNumLit(spd)) {
        const s = Math.max(-100, Math.min(100, Number(spd)));
        const tk = s === 0 ? 0 : (307 + Math.floor((s * 205) / 100));
        return `_pw(${ch},0,${tk})`;
      }
      return `_pw(${ch},0,0 if ${spd}==0 else 307+int(max(-100,min(100,${spd}))*205//100))`;
    });

    regCmd('pcaServoUs', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const us = this._getArg(g, b, 'US', '1500');
      if (isNumLit(us)) {
        const u = Math.max(0, Math.min(20000, Number(us)));
        const tk = Math.floor((u * 4096) / 20000);
        return `_pw(${ch},0,${tk})`;
      }
      return `_pw(${ch},0,int(max(0,min(20000,${us}))*4096//20000))`;
    });

    regCmd('pcaRelease', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      return `_pw(${ch},0,0)`;
    });

    regCmd('pcaPwmDuty', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const duty = this._getArg(g, b, 'DUTY', '50');
      if (isNumLit(duty)) {
        const p = Math.max(0, Math.min(100, Number(duty)));
        const tk = Math.floor((p * 4095) / 100);
        return `_pw(${ch},0,${tk})`;
      }
      return `_pw(${ch},0,int(max(0,min(100,${duty}))*4095//100))`;
    });

    regCmd('pcaPwmRaw', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const on = this._getArg(g, b, 'ON', '0');
      const off = this._getArg(g, b, 'OFF', '2048');
      return `_pw(${ch},${on},${off})`;
    });

    regCmd('pcaDcMotor', ['motor'], (g, b) => {
      const ch1 = this._cleanStr(this._getArg(g, b, 'CH1', '0'), '0');
      const ch2 = this._cleanStr(this._getArg(g, b, 'CH2', '1'), '1');
      const spd = this._getArg(g, b, 'SPEED', '60');
      return `_pm(${ch1},${ch2},${spd})`;
    });

    regCmd('pcaStopAll', ['stop_all'], () => `_pa()`);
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

  async _ensureReplCore(board) {
    const initStmts = [
      'import time',
      'from machine import Pin,I2C',
      '_p=None;_a=64',
      MPY_METHODS.core.code.slice(1, 6).join('\n'),
      MPY_METHODS.core.code.slice(6).join('\n')
    ];
    if (board.repl) {
      const check = await board.repl.execLine("print('$tmp=', '_pi' in globals())\r\n", 1500);
      if (!check || !String(check).includes('True')) {
        for (const stmt of initStmts) {
          if (board.repl.exec_raw) await board.repl.exec_raw(stmt + '\r\n');
          else await board.repl.execLine(stmt + '\r\n', 2000);
        }
      }
      return;
    }
    if (!this._replReady && typeof board.micropyExec === 'function') {
      for (const stmt of initStmts) {
        await board.micropyExec(stmt + '\r\n');
      }
      this._replReady = true;
    }
  }

  async _execRepl(pyLine, timeout = 3000) {
    const board = this._getConnectedBoard();
    if (!board) return;
    try {
      await this._ensureReplCore(board);
      if (board.repl) {
        await board.repl.execLine(`${pyLine}\r\n`, timeout);
      } else if (typeof board.micropyExecLine === 'function') {
        await board.micropyExecLine(pyLine, false, timeout);
      }
    } catch (e) {
      console.warn('[nanobitPca9685 REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: 'Nanobit PCA9685',
      masterExt: 'nanobit@kext',
      color1: '#F59E0B',
      color2: '#D97706',
      color3: '#B45309',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        {
          func: 'noop',
          blockType: 'divlabel',
          text: '1. PCA9685 I2C 初始化與頻率'
        },
        {
          opcode: 'pcaInit',
          blockType: 'command',
          text: '初始化 PCA9685 I2C位址 [ADDR] 頻率 [FREQ] Hz',
          arguments: {
            ADDR: { type: 'string', menu: 'PCA_ADDR', defaultValue: '64' },
            FREQ: { type: 'number', defaultValue: 50 }
          }
        },
        {
          opcode: 'pcaSetFreq',
          blockType: 'command',
          text: '設定 PCA9685 PWM頻率為 [FREQ] Hz (24~1526)',
          arguments: {
            FREQ: { type: 'number', defaultValue: 50 }
          }
        },
        {
          func: 'noop',
          blockType: 'divlabel',
          text: '2. 16 路舵機控制 (S0~S15)'
        },
        {
          opcode: 'pcaServo180',
          blockType: 'command',
          text: '180°舵機 通道 [CH] 轉至 [DEG] °',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 90 }
          }
        },
        {
          opcode: 'pcaServo270',
          blockType: 'command',
          text: '270°舵機 通道 [CH] 轉至 [DEG] °',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 135 }
          }
        },
        {
          opcode: 'pcaServo360',
          blockType: 'command',
          text: '360°連續舵機 通道 [CH] 速度 [SPEED] % (-100~100)',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            SPEED: { type: 'number', defaultValue: 0 }
          }
        },
        {
          opcode: 'pcaServoUs',
          blockType: 'command',
          text: '舵機 通道 [CH] 脈寬 [US] µs (500~2500)',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            US: { type: 'number', defaultValue: 1500 }
          }
        },
        {
          opcode: 'pcaRelease',
          blockType: 'command',
          text: '釋放舵機／關閉輸出 通道 [CH]',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' }
          }
        },
        {
          func: 'noop',
          blockType: 'divlabel',
          text: '3. 12-bit PWM / LED / 直流馬達'
        },
        {
          opcode: 'pcaPwmDuty',
          blockType: 'command',
          text: 'PWM 通道 [CH] 佔空比 [DUTY] % (0~100)',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            DUTY: { type: 'number', defaultValue: 50 }
          }
        },
        {
          opcode: 'pcaPwmRaw',
          blockType: 'command',
          text: 'PWM 通道 [CH] 原始值 ON [ON] OFF [OFF] (0~4095)',
          arguments: {
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            ON: { type: 'number', defaultValue: 0 },
            OFF: { type: 'number', defaultValue: 2048 }
          }
        },
        {
          opcode: 'pcaDcMotor',
          blockType: 'command',
          text: '直流馬達 正轉 [CH1] 反轉 [CH2] 速度 [SPEED] % (-100~100)',
          arguments: {
            CH1: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            CH2: { type: 'string', menu: 'PCA_CH', defaultValue: '1' },
            SPEED: { type: 'number', defaultValue: 60 }
          }
        },
        {
          opcode: 'pcaStopAll',
          blockType: 'command',
          text: '關閉 PCA9685 全部 16 路輸出'
        }
      ],
      menus: {
        PCA_ADDR: {
          acceptReporters: true,
          items: [
            { text: '0x40 (預設)', value: '64' },
            { text: '0x41', value: '65' },
            { text: '0x42', value: '66' },
            { text: '0x43', value: '67' },
            { text: '0x44', value: '68' },
            { text: '0x45', value: '69' },
            { text: '0x46', value: '70' },
            { text: '0x47', value: '71' }
          ]
        },
        PCA_CH: {
          acceptReporters: true,
          items: Array.from({ length: 16 }, (_, i) => ({
            text: `S${i} (通道 ${i})`,
            value: String(i)
          }))
        }
      }
    };
  }

  pcaInit(args) {
    return this._execRepl(`_pi(${Number((args && args.ADDR) || 64)},${Number((args && args.FREQ) || 50)})`);
  }
  pcaSetFreq(args) {
    const f = Math.max(24, Math.min(1526, Number((args && args.FREQ) || 50)));
    return this._execRepl(`_pi(_a,${f})`);
  }
  pcaServo180(args) {
    const ch = Number((args && args.CH) || 0);
    const d = Math.max(0, Math.min(180, Number((args && args.DEG) ?? 90)));
    const tk = 102 + Math.floor((d * 410) / 180);
    return this._execRepl(`_pw(${ch},0,${tk})`);
  }
  pcaServo270(args) {
    const ch = Number((args && args.CH) || 0);
    const d = Math.max(0, Math.min(270, Number((args && args.DEG) ?? 135)));
    const tk = 102 + Math.floor((d * 410) / 270);
    return this._execRepl(`_pw(${ch},0,${tk})`);
  }
  pcaServo360(args) {
    const ch = Number((args && args.CH) || 0);
    const s = Math.max(-100, Math.min(100, Number((args && args.SPEED) || 0)));
    const tk = s === 0 ? 0 : (307 + Math.floor((s * 205) / 100));
    return this._execRepl(`_pw(${ch},0,${tk})`);
  }
  pcaServoUs(args) {
    const ch = Number((args && args.CH) || 0);
    const u = Math.max(0, Math.min(20000, Number((args && args.US) ?? 1500)));
    const tk = Math.floor((u * 4096) / 20000);
    return this._execRepl(`_pw(${ch},0,${tk})`);
  }
  pcaRelease(args) {
    return this._execRepl(`_pw(${Number((args && args.CH) || 0)},0,0)`);
  }
  pcaPwmDuty(args) {
    const ch = Number((args && args.CH) || 0);
    const p = Math.max(0, Math.min(100, Number((args && args.DUTY) ?? 50)));
    const tk = Math.floor((p * 4095) / 100);
    return this._execRepl(`_pw(${ch},0,${tk})`);
  }
  pcaPwmRaw(args) {
    const ch = Number((args && args.CH) || 0);
    const on = Number((args && args.ON) || 0);
    const off = Number((args && args.OFF) ?? 2048);
    return this._execRepl(`_pw(${ch},${on},${off})`);
  }
  pcaDcMotor(args) {
    const c1 = Number((args && args.CH1) || 0);
    const c2 = Number((args && args.CH2) || 1);
    const s = Number((args && args.SPEED) || 0);
    const v = Math.floor((Math.min(100, Math.abs(s)) * 4095) / 100);
    return this._execRepl(s >= 0 ? `_pw(${c1},0,${v});_pw(${c2},0,0)` : `_pw(${c1},0,0);_pw(${c2},0,${v})`);
  }
  pcaStopAll() {
    return this._execRepl(`_p and _p.writeto(_a,b'\\xfa\\0\\0\\0\\x10')`);
  }
}

module.exports = NanobitPca9685Extension;