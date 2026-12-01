/* Nanobit I2C ServoControl 16-Channel Servo & PWM Extension v1.0.0 */
const EXT_ID = 'servocontrol';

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

// Hardware-verified on Nano:bit (NRF51822, MicroPython v1.11, ~3.8 KB RAM, no float, no time.sleep).
// Pin(0) = I2C_SCL (P19), Pin(30) = I2C_SDA (P20). Auto-detects both normal and swapped wiring.
const MPY_METHODS = {
  core: {
    deps: [],
    code: [
      "def sleep(s):sleep_ms(s*1000)",
      "_a=64",
      "def _pw(c,f):_p.writeto(_a,bytes((6+4*c,0,0,f&255,f>>8)))"
    ]
  },
  smooth: {
    deps: [],
    code: [
      "def sleep(s):sleep_ms(s*1000)",
      "_a=64;_u={}",
      "def _pw(c,f,ms=0):",
      " s=_u.get(c,f);n=max(1,ms//20)",
      " for i in range(1,n+1):v=s+(f-s)*i//n;_p.writeto(_a,bytes((6+4*c,0,0,v&255,v>>8)));ms and sleep_ms(20)",
      " _u[c]=f"
    ]
  },
  raw: {
    deps: ['core'],
    code: [
      "def _pr(c,o,f):_p.writeto(_a,bytes((6+4*c,o&255,o>>8,f&255,f>>8)))"
    ]
  },
  freq: {
    deps: ['core'],
    code: [
      "def _pf(f):",
      " for m in(b'\\0\\x11',bytes((254,6103//f-1)),b'\\0\\x21'):_p.writeto(_a,m)",
      " sleep_ms(5);_p.writeto(_a,b'\\0\\xa1')"
    ]
  },
  motor: {
    deps: ['core'],
    code: [
      "def _pm(a,b,s):",
      " v=min(100,abs(s))*4095//100",
      " _pw(a,v if s>=0 else 0);_pw(b,0 if s>=0 else v)"
    ]
  },
  stop_all: {
    deps: ['core'],
    code: [
      "def _pa():_p.writeto(_a,b'\\xfa\\0\\0\\0\\x10')"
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
  // If smooth is active, it supersedes core (avoid duplicate _pw definition)
  if (active.has('smooth')) active.delete('core');
  const lines = [];
  for (const k of MPY_ORDER) {
    if (active.has(k)) lines.push(...MPY_METHODS[k].code);
  }
  return lines.join('\n');
}

function isNumLit(expr) {
  return /^-?\d+(\.\d+)?$/.test(String(expr).trim());
}

class NanobitServoControlExtension {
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
    gen.definitions_['import_time'] = 'from time import sleep_ms';
    gen.definitions_['import_nb_i2c'] = 'from machine import Pin,I2C';
    gen.definitions_['kb_nb_sc_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['SC_ADDR', 'SC_CH'];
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

    regCmd('scInit', ['core'], (g, b) => {
      const addr = this._cleanStr(this._getArg(g, b, 'ADDR', '64'), '64');
      const freq = this._getArg(g, b, 'FREQ', '50');
      const psExpr = isNumLit(freq)
        ? `b'\\xfe\\x${Math.max(3, Math.min(255, Math.floor(6103 / Number(freq)) - 1)).toString(16).padStart(2, '0')}'`
        : `bytes((254,6103//${freq}-1))`;
      return [
        `_a=${addr};_p=I2C(0,scl=Pin(0),sda=Pin(30))`,
        `try:_p.writeto(_a,b'\\0\\0')`,
        `except:_p=I2C(0,scl=Pin(30),sda=Pin(0))`,
        `for m in(b'\\0\\0',b'\\1\\4',b'\\0\\x11',${psExpr},b'\\0\\x21'):_p.writeto(_a,m)`,
        `sleep_ms(5);_p.writeto(_a,b'\\0\\xa1')`
      ].join('\n');
    });

    regCmd('scSetFreq', ['freq'], (g, b) => {
      const freq = this._getArg(g, b, 'FREQ', '50');
      return `_pf(${freq})`;
    });

    regCmd('scServo180', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const deg = this._getArg(g, b, 'DEG', '90');
      if (isNumLit(deg)) {
        const d = Math.max(0, Math.min(180, Number(deg)));
        const tk = 102 + Math.floor((d * 410) / 180);
        return `_pw(${ch},${tk})`;
      }
      return `_pw(${ch},102+max(0,min(180,${deg}))*410//180)`;
    });

    regCmd('scServo180Time', ['smooth'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const deg = this._getArg(g, b, 'DEG', '90');
      const ms = this._getArg(g, b, 'MS', '2000');
      if (isNumLit(deg)) {
        const d = Math.max(0, Math.min(180, Number(deg)));
        const tk = 102 + Math.floor((d * 410) / 180);
        return `_pw(${ch},${tk},${ms})`;
      }
      return `_pw(${ch},102+max(0,min(180,${deg}))*410//180,${ms})`;
    });

    regCmd('scServo270', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const deg = this._getArg(g, b, 'DEG', '135');
      if (isNumLit(deg)) {
        const d = Math.max(0, Math.min(270, Number(deg)));
        const tk = 102 + Math.floor((d * 410) / 270);
        return `_pw(${ch},${tk})`;
      }
      return `_pw(${ch},102+max(0,min(270,${deg}))*410//270)`;
    });

    regCmd('scServo270Time', ['smooth'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const deg = this._getArg(g, b, 'DEG', '135');
      const ms = this._getArg(g, b, 'MS', '2000');
      if (isNumLit(deg)) {
        const d = Math.max(0, Math.min(270, Number(deg)));
        const tk = 102 + Math.floor((d * 410) / 270);
        return `_pw(${ch},${tk},${ms})`;
      }
      return `_pw(${ch},102+max(0,min(270,${deg}))*410//270,${ms})`;
    });

    regCmd('scServo360', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const spd = this._getArg(g, b, 'SPEED', '0');
      if (isNumLit(spd)) {
        const s = Math.max(-100, Math.min(100, Number(spd)));
        const tk = s === 0 ? 0 : (307 + Math.floor((s * 205) / 100));
        return `_pw(${ch},${tk})`;
      }
      return `_pw(${ch},0 if ${spd}==0 else 307+max(-100,min(100,${spd}))*205//100)`;
    });

    regCmd('scServoUs', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const us = this._getArg(g, b, 'US', '1500');
      if (isNumLit(us)) {
        const u = Math.max(0, Math.min(20000, Number(us)));
        const tk = Math.floor((u * 4096) / 20000);
        return `_pw(${ch},${tk})`;
      }
      return `_pw(${ch},max(0,min(20000,${us}))*4096//20000)`;
    });

    regCmd('scRelease', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      return `_pw(${ch},0)`;
    });

    regCmd('scPwmDuty', ['core'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const duty = this._getArg(g, b, 'DUTY', '50');
      if (isNumLit(duty)) {
        const p = Math.max(0, Math.min(100, Number(duty)));
        const tk = Math.floor((p * 4095) / 100);
        return `_pw(${ch},${tk})`;
      }
      return `_pw(${ch},max(0,min(100,${duty}))*4095//100)`;
    });

    regCmd('scPwmRaw', ['raw'], (g, b) => {
      const ch = this._cleanStr(this._getArg(g, b, 'CH', '0'), '0');
      const on = this._getArg(g, b, 'ON', '0');
      const off = this._getArg(g, b, 'OFF', '2048');
      return `_pr(${ch},${on},${off})`;
    });

    regCmd('scDcMotor', ['motor'], (g, b) => {
      const ch1 = this._cleanStr(this._getArg(g, b, 'CH1', '0'), '0');
      const ch2 = this._cleanStr(this._getArg(g, b, 'CH2', '1'), '1');
      const spd = this._getArg(g, b, 'SPEED', '60');
      return `_pm(${ch1},${ch2},${spd})`;
    });

    regCmd('scStopAll', ['stop_all'], () => `_pa()`);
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
      'from time import sleep_ms',
      'from machine import Pin,I2C',
      '_a=64;_u={}',
      MPY_METHODS.smooth.code.slice(2).join('\n'),
      '_p=I2C(0,scl=Pin(0),sda=Pin(30))\ntry:_p.writeto(_a,b\'\\0\\0\')\nexcept:_p=I2C(0,scl=Pin(30),sda=Pin(0))',
      'for m in(b\'\\0\\0\',b\'\\1\\4\',b\'\\0\\x11\',b\'\\xfe\\x79\',b\'\\0\\x21\'):_p.writeto(_a,m)\nsleep_ms(5);_p.writeto(_a,b\'\\0\\xa1\')'
    ];
    if (board.repl) {
      const check = await board.repl.execLine("print('$tmp=', '_pw' in globals())\r\n", 1500);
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
      console.warn('[servocontrol REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: 'ServoControl',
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
          text: '1. ServoControl I2C 初始化與頻率'
        },
        {
          opcode: 'scInit',
          blockType: 'command',
          text: '初始化 ServoControl I2C位址 [ADDR] 頻率 [FREQ] Hz',
          arguments: {
            ADDR: { type: 'string', menu: 'SC_ADDR', defaultValue: '64' },
            FREQ: { type: 'number', defaultValue: 50 }
          }
        },
        {
          opcode: 'scSetFreq',
          blockType: 'command',
          text: '設定 ServoControl PWM頻率為 [FREQ] Hz (24~1526)',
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
          opcode: 'scServo180',
          blockType: 'command',
          text: '180°舵機 通道 [CH] 轉至 [DEG] °',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 90 }
          }
        },
        {
          opcode: 'scServo180Time',
          blockType: 'command',
          text: '180°舵機 通道 [CH] 轉至 [DEG] ° 耗時 [MS] ms',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 90 },
            MS: { type: 'number', defaultValue: 2000 }
          }
        },
        {
          opcode: 'scServo270',
          blockType: 'command',
          text: '270°舵機 通道 [CH] 轉至 [DEG] °',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 135 }
          }
        },
        {
          opcode: 'scServo270Time',
          blockType: 'command',
          text: '270°舵機 通道 [CH] 轉至 [DEG] ° 耗時 [MS] ms',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 135 },
            MS: { type: 'number', defaultValue: 2000 }
          }
        },
        {
          opcode: 'scServo360',
          blockType: 'command',
          text: '360°連續舵機 通道 [CH] 速度 [SPEED] % (-100~100)',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            SPEED: { type: 'number', defaultValue: 0 }
          }
        },
        {
          opcode: 'scServoUs',
          blockType: 'command',
          text: '舵機 通道 [CH] 脈寬 [US] µs (500~2500)',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            US: { type: 'number', defaultValue: 1500 }
          }
        },
        {
          opcode: 'scRelease',
          blockType: 'command',
          text: '釋放舵機／關閉輸出 通道 [CH]',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' }
          }
        },
        {
          func: 'noop',
          blockType: 'divlabel',
          text: '3. 12-bit PWM / LED / 直流馬達'
        },
        {
          opcode: 'scPwmDuty',
          blockType: 'command',
          text: 'PWM 通道 [CH] 佔空比 [DUTY] % (0~100)',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            DUTY: { type: 'number', defaultValue: 50 }
          }
        },
        {
          opcode: 'scPwmRaw',
          blockType: 'command',
          text: 'PWM 通道 [CH] 原始值 ON [ON] OFF [OFF] (0~4095)',
          arguments: {
            CH: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            ON: { type: 'number', defaultValue: 0 },
            OFF: { type: 'number', defaultValue: 2048 }
          }
        },
        {
          opcode: 'scDcMotor',
          blockType: 'command',
          text: '直流馬達 正轉 [CH1] 反轉 [CH2] 速度 [SPEED] % (-100~100)',
          arguments: {
            CH1: { type: 'string', menu: 'SC_CH', defaultValue: '0' },
            CH2: { type: 'string', menu: 'SC_CH', defaultValue: '1' },
            SPEED: { type: 'number', defaultValue: 60 }
          }
        },
        {
          opcode: 'scStopAll',
          blockType: 'command',
          text: '關閉 ServoControl 全部 16 路輸出'
        }
      ],
      menus: {
        SC_ADDR: {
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
        SC_CH: {
          acceptReporters: true,
          items: Array.from({ length: 16 }, (_, i) => ({
            text: `S${i} (通道 ${i})`,
            value: String(i)
          }))
        }
      }
    };
  }

  scInit(args) {
    const a = Number((args && args.ADDR) || 64);
    const f = Math.max(24, Math.min(1526, Number((args && args.FREQ) || 50)));
    const ps = Math.max(3, Math.min(255, Math.floor(6103 / f) - 1));
    return this._execRepl(`_a=${a};for m in(b'\\0\\0',b'\\1\\4',b'\\0\\x11',bytes((254,${ps})),b'\\0\\x21'):_p.writeto(_a,m)\nsleep_ms(5);_p.writeto(_a,b'\\0\\xa1')`);
  }
  scSetFreq(args) {
    const f = Math.max(24, Math.min(1526, Number((args && args.FREQ) || 50)));
    const ps = Math.max(3, Math.min(255, Math.floor(6103 / f) - 1));
    return this._execRepl(`for m in(b'\\0\\x11',bytes((254,${ps})),b'\\0\\x21'):_p.writeto(_a,m)\nsleep_ms(5);_p.writeto(_a,b'\\0\\xa1')`);
  }
  scServo180(args) {
    const ch = Number((args && args.CH) || 0);
    const d = Math.max(0, Math.min(180, Number((args && args.DEG) ?? 90)));
    const tk = 102 + Math.floor((d * 410) / 180);
    return this._execRepl(`_pw(${ch},${tk})`);
  }
  scServo180Time(args) {
    const ch = Number((args && args.CH) || 0);
    const d = Math.max(0, Math.min(180, Number((args && args.DEG) ?? 90)));
    const ms = Math.max(0, Number((args && args.MS) ?? 2000));
    const tk = 102 + Math.floor((d * 410) / 180);
    return this._execRepl(`_pw(${ch},${tk},${ms})`, ms + 2500);
  }
  scServo270(args) {
    const ch = Number((args && args.CH) || 0);
    const d = Math.max(0, Math.min(270, Number((args && args.DEG) ?? 135)));
    const tk = 102 + Math.floor((d * 410) / 270);
    return this._execRepl(`_pw(${ch},${tk})`);
  }
  scServo270Time(args) {
    const ch = Number((args && args.CH) || 0);
    const d = Math.max(0, Math.min(270, Number((args && args.DEG) ?? 135)));
    const ms = Math.max(0, Number((args && args.MS) ?? 2000));
    const tk = 102 + Math.floor((d * 410) / 270);
    return this._execRepl(`_pw(${ch},${tk},${ms})`, ms + 2500);
  }
  scServo360(args) {
    const ch = Number((args && args.CH) || 0);
    const s = Math.max(-100, Math.min(100, Number((args && args.SPEED) || 0)));
    const tk = s === 0 ? 0 : (307 + Math.floor((s * 205) / 100));
    return this._execRepl(`_pw(${ch},${tk})`);
  }
  scServoUs(args) {
    const ch = Number((args && args.CH) || 0);
    const u = Math.max(0, Math.min(20000, Number((args && args.US) ?? 1500)));
    const tk = Math.floor((u * 4096) / 20000);
    return this._execRepl(`_pw(${ch},${tk})`);
  }
  scRelease(args) {
    return this._execRepl(`_pw(${Number((args && args.CH) || 0)},0)`);
  }
  scPwmDuty(args) {
    const ch = Number((args && args.CH) || 0);
    const p = Math.max(0, Math.min(100, Number((args && args.DUTY) ?? 50)));
    const tk = Math.floor((p * 4095) / 100);
    return this._execRepl(`_pw(${ch},${tk})`);
  }
  scPwmRaw(args) {
    const ch = Number((args && args.CH) || 0);
    const on = Number((args && args.ON) || 0);
    const off = Number((args && args.OFF) ?? 2048);
    return this._execRepl(`_p.writeto(_a,bytes((6+4*${ch},${on}&255,${on}>>8,${off}&255,${off}>>8)))`);
  }
  scDcMotor(args) {
    const c1 = Number((args && args.CH1) || 0);
    const c2 = Number((args && args.CH2) || 1);
    const s = Number((args && args.SPEED) || 0);
    const v = Math.floor((Math.min(100, Math.abs(s)) * 4095) / 100);
    return this._execRepl(s >= 0 ? `_pw(${c1},${v});_pw(${c2},0)` : `_pw(${c1},0);_pw(${c2},${v})`);
  }
  scStopAll() {
    return this._execRepl(`_p and _p.writeto(_a,b'\\xfa\\0\\0\\0\\x10')`);
  }
}

module.exports = NanobitServoControlExtension;