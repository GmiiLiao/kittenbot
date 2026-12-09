/* 未來板 (FutureBoard ESP32) + 方糖盒 (SugarBox) 4軸編碼馬達機械手臂擴展插件 v1.0.0
 * 適用：原版未來板 (ESP32, futureboard@kext) + 方糖盒 P2/P12 串列編碼馬達 (ID 1~8)
 * 預設 4 軸運動範圍規格 (可透過積木自由調整軟限位與減速比)：
 *   - J1 底座旋轉 (Base)    : -135° ~ +135° (預設 ID 1, 原點 0°)
 *   - J2 大臂俯仰 (Shoulder):  -45° ~  +90° (預設 ID 2, 原點 0°)
 *   - J3 小臂俯仰 (Elbow)   :  -90° ~  +90° (預設 ID 3, 原點 0°)
 *   - J4 夾爪/腕部 (Gripper):    0° ~  +90° (預設 ID 4, 0°閉合 ~ 90°全開)
 * 支援：
 *   1. 線上即時互動模式 (透過未來板 REPL 即時執行 MicroPython)
 *   2. 離線 MicroPython 按需精簡轉碼與下載至未來板獨立運行
 */
const EXT_ID = 'futureSugarBoxArm';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#6D28D9"/><rect x="24" y="96" width="80" height="16" rx="6" fill="#DDD6FE"/><line x1="64" y1="96" x2="40" y2="58" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/><line x1="40" y1="58" x2="86" y2="34" stroke="#FDE047" stroke-width="9" stroke-linecap="round"/><circle cx="64" cy="96" r="8" fill="#A78BFA"/><circle cx="40" cy="58" r="8" fill="#A78BFA"/><circle cx="86" cy="34" r="7" fill="#38BDF8"/><path d="M90 26 L104 20 M92 38 L106 44" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/></svg>';
const menuIconURI = 'data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg);

const MPY_HEADER = [
  "class _KBSugarBoxArm4:",
  " _v=10",
  " def __init__(s):",
  "  s.em=None;s.ids=[1,2,3,4];s.dirs=[1,1,1,1];s.rat=[1.0,1.0,1.0,1.0]",
  "  s.mn=[-135.0,-45.0,-90.0,0.0];s.mx=[135.0,90.0,90.0,90.0]",
  "  s.p=[None]*4;s.a=[0.0]*4;s.z=[0.0]*4;s.tg=[0.0]*4;s.wp={}"
];
const MPY_FOOTER = ["_kb_sb_arm=_KBSugarBoxArm4()"];
const MPY_METHODS = {
  _w: { deps: [], code: [
    " def _w(s,d):return((float(d)+180.0)%360.0)-180.0"
  ]},
  _cl: { deps: [], code: [
    " def _cl(s,i,deg):return max(s.mn[i],min(s.mx[i],float(deg)))"
  ]},
  _upd: { deps: ['_w'], code: [
    " def _upd(s):",
    "  if s.em is None:return",
    "  import time",
    "  for i,mid in enumerate(s.ids):",
    "   try:",
    "    pv=s.em.get_position(mid);time.sleep_ms(6)",
    "    if pv is not None:",
    "     pv=float(pv)",
    "     if s.p[i] is None:s.p[i]=pv",
    "     d=pv-s.p[i]",
    "     if abs(d)>180.0:d=s._w(d)",
    "     s.p[i]=pv;s.a[i]+=d*s.dirs[i]",
    "   except Exception:pass"
  ]},
  arm_init: { deps: ['_upd'], code: [
    " def arm_init(s,i1=1,d1=1,i2=2,d2=1,i3=3,d3=1,i4=4,d4=1):",
    "  import time",
    "  s.ids=[int(i1),int(i2),int(i3),int(i4)]",
    "  s.dirs=[1 if int(x)>=0 else -1 for x in (d1,d2,d3,d4)]",
    "  s.p=[None]*4;s.a=[0.0]*4;s.z=[0.0]*4;s.tg=[0.0]*4",
    "  from encoderMotor import EncoderMotor",
    "  s.em=EncoderMotor('P2','P12',timeout_ms=25)",
    "  for mid in s.ids:",
    "   try:s.em.quick_query(mid);time.sleep_ms(8);s.em.set_mode(2,mid);time.sleep_ms(6)",
    "   except Exception:pass",
    "  s._upd();s.z=[x for x in s.a]"
  ]},
  set_limit: { deps: [], code: [
    " def set_limit(s,ax,mn,mx,ratio=1.0):",
    "  i=int(ax)",
    "  if 0<=i<4:",
    "   lo,hi=float(mn),float(mx)",
    "   if lo>hi:lo,hi=hi,lo",
    "   s.mn[i]=lo;s.mx[i]=hi;s.rat[i]=max(0.1,float(ratio))"
  ]},
  get_deg: { deps: ['_upd'], code: [
    " def get_deg(s,ax,refresh=True):",
    "  if refresh:s._upd()",
    "  i=int(ax)",
    "  return round((s.a[i]-s.z[i])/s.rat[i],2) if 0<=i<4 else 0.0"
  ]},
  move_all: { deps: ['arm_init', '_upd', '_cl', 'get_deg'], code: [
    " def move_all(s,a1,a2,a3,a4,spd=120):",
    "  import time",
    "  if s.em is None:s.arm_init()",
    "  s._upd();sp=max(20.0,min(450.0,abs(float(spd))))",
    "  tgs=[s._cl(i,v) for i,v in enumerate((a1,a2,a3,a4))]",
    "  cur=[s.get_deg(i,False) for i in range(4)]",
    "  md=[abs(tgs[i]-cur[i])*s.rat[i] for i in range(4)]",
    "  mx=max(md)",
    "  if mx<0.3:return",
    "  for i,mid in enumerate(s.ids):",
    "   s.tg[i]=tgs[i]",
    "   if md[i]>=0.3:",
    "    delta=(tgs[i]-cur[i])*s.rat[i]*s.dirs[i]",
    "    v=int(max(18.0,sp*(md[i]/mx)))",
    "    try:s.em.set_mode(2,mid);time.sleep_ms(4);s.em.set_position_speed(mid,int(round(delta)),v);time.sleep_ms(5)",
    "    except Exception:pass",
    "  wt=int((mx/sp)*1000.0)+180;t0=time.ticks_ms()",
    "  while time.ticks_diff(time.ticks_ms(),t0)<wt:s._upd();time.sleep_ms(15)"
  ]},
  move_axis: { deps: ['arm_init', '_upd', '_cl', 'get_deg'], code: [
    " def move_axis(s,ax,mode='abs',deg=0,spd=120):",
    "  import time;i=int(ax)",
    "  if not (0<=i<4):return",
    "  if s.em is None:s.arm_init()",
    "  s._upd();cur=s.get_deg(i,False)",
    "  t=float(deg) if str(mode)=='abs' else cur+float(deg)",
    "  t=s._cl(i,t);s.tg[i]=t;md=abs(t-cur)*s.rat[i]",
    "  if md<0.3:return",
    "  sp=int(max(20.0,min(450.0,abs(float(spd)))))",
    "  delta=(t-cur)*s.rat[i]*s.dirs[i];mid=s.ids[i]",
    "  try:s.em.set_mode(2,mid);time.sleep_ms(4);s.em.set_position_speed(mid,int(round(delta)),sp);time.sleep_ms(5)",
    "  except Exception:pass",
    "  wt=int((md/float(sp))*1000.0)+160;t0=time.ticks_ms()",
    "  while time.ticks_diff(time.ticks_ms(),t0)<wt:s._upd();time.sleep_ms(15)"
  ]},
  set_spd: { deps: ['arm_init', 'get_deg'], code: [
    " def set_spd(s,ax,spd=0):",
    "  import time;i=int(ax)",
    "  if not (0<=i<4):return",
    "  if s.em is None:s.arm_init()",
    "  v=float(spd);mid=s.ids[i]",
    "  if v==0:s.em.set_speed(mid,0,0);time.sleep_ms(5);return",
    "  cur=s.get_deg(i,True)",
    "  if (v>0 and cur>=s.mx[i]) or (v<0 and cur<=s.mn[i]):s.em.set_speed(mid,0,0);time.sleep_ms(5);return",
    "  v=max(-450.0,min(450.0,v))*s.dirs[i]",
    "  s.em.set_speed(mid,int(v),0);time.sleep_ms(5)"
  ]},
  home_act: { deps: ['arm_init', '_upd', 'move_all'], code: [
    " def home_act(s,act='go_home'):",
    "  import time;a=str(act)",
    "  if s.em is None:s.arm_init()",
    "  if a=='set_zero':s._upd();s.z=[x for x in s.a];s.tg=[0.0]*4",
    "  elif a=='go_home':s.move_all(0,0,0,0,100)",
    "  elif a=='stop':",
    "   for mid in s.ids:s.em.set_speed(mid,0,0);time.sleep_ms(5)",
    "  elif a=='release':",
    "   for mid in s.ids:",
    "    try:s.em.set_mode(0,mid);time.sleep_ms(5)",
    "    except Exception:s.em.set_speed(mid,0,0);time.sleep_ms(5)",
    "  elif a=='hold':",
    "   s._upd()",
    "   for mid in s.ids:",
    "    try:s.em.set_mode(2,mid);time.sleep_ms(5);s.em.set_speed(mid,0,0);time.sleep_ms(5)",
    "    except Exception:pass"
  ]},
  grip_act: { deps: ['move_axis'], code: [
    " def grip_act(s,act='open',deg=45,spd=120):",
    "  a=str(act)",
    "  if a=='open':s.move_axis(3,'abs',s.mx[3],spd)",
    "  elif a=='close':s.move_axis(3,'abs',s.mn[3],spd)",
    "  else:s.move_axis(3,'abs',deg,spd)"
  ]},
  wp_act: { deps: ['get_deg', 'move_all'], code: [
    " def wp_act(s,act='save',slot=1,spd=120):",
    "  a=str(act);k=int(slot)",
    "  if a=='save':s.wp[k]=[s.get_deg(i,True) for i in range(4)]",
    "  elif a=='goto' and k in s.wp:p=s.wp[k];s.move_all(p[0],p[1],p[2],p[3],spd)",
    "  elif a=='clear':s.wp={}"
  ]},
  play_seq: { deps: ['move_all'], code: [
    " def play_seq(s,st=1,en=4,spd=120,pause=0.3):",
    "  import time;a,b=int(st),int(en);step=1 if b>=a else -1",
    "  for k in range(a,b+step,step):",
    "   if k in s.wp:",
    "    p=s.wp[k];s.move_all(p[0],p[1],p[2],p[3],spd)",
    "    if float(pause)>0:time.sleep_ms(int(float(pause)*1000))"
  ]},
  get_state: { deps: ['get_deg'], code: [
    " def get_state(s,ax=0,m='deg'):",
    "  i=int(ax);k=str(m)",
    "  if k=='wp_cnt':return len(s.wp)",
    "  if not (0<=i<4):return 0.0",
    "  if k=='deg':return s.get_deg(i,True)",
    "  if k=='min':return s.mn[i]",
    "  if k=='max':return s.mx[i]",
    "  if k=='target':return round(s.tg[i],2)",
    "  return 0.0"
  ]}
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
  const lines = [...MPY_HEADER];
  for (const k of MPY_ORDER) {
    if (active.has(k)) lines.push(...MPY_METHODS[k].code);
  }
  lines.push(...MPY_FOOTER);
  return lines.join('\n');
}
const MPY_HELPER_DEF = buildMpyHelper(new Set(MPY_ORDER));

class FutureSugarBoxArmExtension {
  constructor(runtime) {
    this.runtime = runtime;
    this.EXTENSION_ID = EXT_ID;
    this.helpersReady = false;
    this._hookedGens = new WeakSet();
    this._usedByDefs = new WeakMap();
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
        bi.masterExt = 'futureboard@kext';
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
            b.svgPath_.setAttribute('fill', b.colour_ || '#7C3AED');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#5B21B6');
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

  _getNumArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) return String(block.getFieldValue(name));
    if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (tb && tb.type && tb.type.includes('_menu_')) {
        try {
          const mv = tb.inputList && tb.inputList[0] && tb.inputList[0].fieldRow && tb.inputList[0].fieldRow[0] && tb.inputList[0].fieldRow[0].value_;
          if (mv !== undefined && mv !== null) return String(mv);
        } catch (e) {}
      }
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return String(defVal);
  }

  _getStrArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) return this._pyQuote(block.getFieldValue(name));
    if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (!tb) return this._pyQuote(defVal);
      if (tb.type === 'text' && typeof tb.getFieldValue === 'function') return this._pyQuote(tb.getFieldValue('TEXT'));
      if (tb.type && tb.type.includes('_menu_')) {
        try {
          const mv = tb.inputList && tb.inputList[0] && tb.inputList[0].fieldRow && tb.inputList[0].fieldRow[0] && tb.inputList[0].fieldRow[0].value_;
          if (mv !== undefined && mv !== null) return this._pyQuote(mv);
        } catch (e) {}
      }
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return this._pyQuote(defVal);
  }

  _ensureGenDefs(gen, usedMethods) {
    if (!gen.definitions_) gen.definitions_ = {};
    let used = this._usedByDefs.get(gen.definitions_);
    if (!used) {
      used = new Set();
      this._usedByDefs.set(gen.definitions_, used);
    }
    (usedMethods || []).forEach((m) => used.add(m));
    gen.definitions_['import_time'] = 'import time';
    gen.definitions_['kb_sugarbox_arm4_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['ARM_ID', 'ARM_DIR', 'ARM_AXIS', 'ARM_HOME', 'ARM_GRIP', 'ARM_MODE', 'ARM_WP', 'ARM_METRIC'];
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

    const regRep = (opcode, methods, fn) => {
      gen.registerBlock(`${EXT_ID}_${opcode}`, (g, block) => {
        const targetGen = (g && g.definitions_) ? g : gen;
        const targetBlock = (block && block.type) ? block : g;
        this._ensureGenDefs(targetGen, methods);
        return [fn(targetGen, targetBlock), targetGen.ORDER_FUNCTION_CALL || 2.2];
      });
    };

    regCmd('armInit', ['arm_init'], (g, b) => `_kb_sb_arm.arm_init(${this._getNumArg(g, b, 'I1', 1)}, ${this._getNumArg(g, b, 'D1', 1)}, ${this._getNumArg(g, b, 'I2', 2)}, ${this._getNumArg(g, b, 'D2', 1)}, ${this._getNumArg(g, b, 'I3', 3)}, ${this._getNumArg(g, b, 'D3', 1)}, ${this._getNumArg(g, b, 'I4', 4)}, ${this._getNumArg(g, b, 'D4', 1)})`);
    regCmd('armSetLimits', ['set_limit'], (g, b) => `_kb_sb_arm.set_limit(${this._getNumArg(g, b, 'AXIS', 0)}, ${this._getNumArg(g, b, 'MIN', -135)}, ${this._getNumArg(g, b, 'MAX', 135)}, ${this._getNumArg(g, b, 'RATIO', 1.0)})`);
    regCmd('armHome', ['home_act'], (g, b) => `_kb_sb_arm.home_act(${this._getStrArg(g, b, 'ACTION', 'go_home')})`);
    regCmd('armGripper', ['grip_act'], (g, b) => `_kb_sb_arm.grip_act(${this._getStrArg(g, b, 'ACTION', 'open')}, ${this._getNumArg(g, b, 'DEG', 45)}, ${this._getNumArg(g, b, 'SPD', 120)})`);

    regCmd('armMoveAll', ['move_all'], (g, b) => `_kb_sb_arm.move_all(${this._getNumArg(g, b, 'A1', 0)}, ${this._getNumArg(g, b, 'A2', 0)}, ${this._getNumArg(g, b, 'A3', 0)}, ${this._getNumArg(g, b, 'A4', 0)}, ${this._getNumArg(g, b, 'SPD', 120)})`);
    regCmd('armMoveAxis', ['move_axis'], (g, b) => `_kb_sb_arm.move_axis(${this._getNumArg(g, b, 'AXIS', 0)}, ${this._getStrArg(g, b, 'MODE', 'abs')}, ${this._getNumArg(g, b, 'DEG', 30)}, ${this._getNumArg(g, b, 'SPD', 120)})`);
    regCmd('armSetSpeed', ['set_spd'], (g, b) => `_kb_sb_arm.set_spd(${this._getNumArg(g, b, 'AXIS', 0)}, ${this._getNumArg(g, b, 'SPD', 0)})`);

    regCmd('armWaypoint', ['wp_act'], (g, b) => `_kb_sb_arm.wp_act(${this._getStrArg(g, b, 'ACTION', 'save')}, ${this._getNumArg(g, b, 'SLOT', 1)}, ${this._getNumArg(g, b, 'SPD', 120)})`);
    regCmd('armPlaySeq', ['play_seq'], (g, b) => `_kb_sb_arm.play_seq(${this._getNumArg(g, b, 'START', 1)}, ${this._getNumArg(g, b, 'END', 4)}, ${this._getNumArg(g, b, 'SPD', 120)}, ${this._getNumArg(g, b, 'PAUSE', 0.3)})`);
    regRep('armGetState', ['get_state'], (g, b) => `_kb_sb_arm.get_state(${this._getNumArg(g, b, 'AXIS', 0)}, ${this._getStrArg(g, b, 'METRIC', 'deg')})`);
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
        for (const k of ['futureboard@kext', 'futureboard', 'FutureBoard', ...keys]) {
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

  async _execRepl(pyLine, isReporter = false, timeout = 5000) {
    const board = this._getConnectedBoard();
    if (!board) return isReporter ? 0 : undefined;
    try {
      if (board.repl) {
        const check = await board.repl.execLine("print('$tmp=', getattr(globals().get('_kb_sb_arm'), '_v', 0)==10)\r\n", 2000);
        if (!check || !String(check).includes('True')) {
          if (board.repl.exec_raw) {
            await board.repl.exec_raw(MPY_HELPER_DEF + '\r\n');
          } else {
            await board.repl.execLine(MPY_HELPER_DEF + '\r\n', 5000);
          }
        }
        if (isReporter) {
          const out = await board.repl.execLine(`print('$tmp=', ${pyLine})\r\n`, timeout);
          if (typeof out === 'string' && out.includes('$tmp=')) {
            return Number(out.split('$tmp=')[1].split(/[\r\n]/)[0].trim()) || 0;
          }
          if (board.processMPYResult) return board.processMPYResult(out, pyLine);
          return out;
        }
        await board.repl.execLine(`${pyLine}\r\n`, timeout);
        return;
      }
      if (typeof board.micropyExecLine === 'function') {
        if (!this.helpersReady && typeof board.micropyExec === 'function') {
          await board.micropyExec(MPY_HELPER_DEF + '\r\n');
          this.helpersReady = true;
        }
        if (isReporter) {
          return await board.micropyExecLine(`print('$tmp=', ${pyLine})`, true, timeout);
        }
        await board.micropyExecLine(pyLine, false, timeout);
      }
    } catch (e) {
      console.warn('[futureSugarBoxArm REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: '方糖盒4軸手臂',
      masterExt: 'futureboard@kext',
      color1: '#7C3AED',
      color2: '#6D28D9',
      color3: '#5B21B6',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. 4軸機械手臂初始化與運動範圍保護 (電機 ID 1~8)' },
        {
          opcode: 'armInit',
          blockType: 'command',
          text: '初始化 4軸手臂 J1底座[I1]([D1]) J2大臂[I2]([D2]) J3小臂[I3]([D3]) J4夾爪[I4]([D4])',
          arguments: {
            I1: { type: 'string', menu: 'ARM_ID', defaultValue: '1' },
            D1: { type: 'string', menu: 'ARM_DIR', defaultValue: '1' },
            I2: { type: 'string', menu: 'ARM_ID', defaultValue: '2' },
            D2: { type: 'string', menu: 'ARM_DIR', defaultValue: '1' },
            I3: { type: 'string', menu: 'ARM_ID', defaultValue: '3' },
            D3: { type: 'string', menu: 'ARM_DIR', defaultValue: '1' },
            I4: { type: 'string', menu: 'ARM_ID', defaultValue: '4' },
            D4: { type: 'string', menu: 'ARM_DIR', defaultValue: '1' }
          }
        },
        {
          opcode: 'armSetLimits',
          blockType: 'command',
          text: '設定 [AXIS] 軟限位 最小[MIN]° 最大[MAX]° 減速比[RATIO]',
          arguments: {
            AXIS: { type: 'string', menu: 'ARM_AXIS', defaultValue: '0' },
            MIN: { type: 'number', defaultValue: -135 },
            MAX: { type: 'number', defaultValue: 135 },
            RATIO: { type: 'number', defaultValue: 1.0 }
          }
        },
        {
          opcode: 'armHome',
          blockType: 'command',
          text: '手臂原點與扭力 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'ARM_HOME', defaultValue: 'go_home' }
          }
        },
        {
          opcode: 'armGripper',
          blockType: 'command',
          text: '夾爪 J4 [ACTION] 角度[DEG]° 速度[SPD]度/秒',
          arguments: {
            ACTION: { type: 'string', menu: 'ARM_GRIP', defaultValue: 'open' },
            DEG: { type: 'number', defaultValue: 45 },
            SPD: { type: 'number', defaultValue: 120 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. 四軸同步聯動與單軸控制' },
        {
          opcode: 'armMoveAll',
          blockType: 'command',
          text: '四軸同步移動 J1[A1]° J2[A2]° J3[A3]° J4[A4]° 速度[SPD]度/秒',
          arguments: {
            A1: { type: 'number', defaultValue: 0 },
            A2: { type: 'number', defaultValue: 0 },
            A3: { type: 'number', defaultValue: 0 },
            A4: { type: 'number', defaultValue: 0 },
            SPD: { type: 'number', defaultValue: 120 }
          }
        },
        {
          opcode: 'armMoveAxis',
          blockType: 'command',
          text: '單軸控制 [AXIS] [MODE] [DEG]° 速度[SPD]度/秒',
          arguments: {
            AXIS: { type: 'string', menu: 'ARM_AXIS', defaultValue: '0' },
            MODE: { type: 'string', menu: 'ARM_MODE', defaultValue: 'abs' },
            DEG: { type: 'number', defaultValue: 30 },
            SPD: { type: 'number', defaultValue: 120 }
          }
        },
        {
          opcode: 'armSetSpeed',
          blockType: 'command',
          text: '單軸持續微調 [AXIS] 速度[SPD]度/秒 (0為停止)',
          arguments: {
            AXIS: { type: 'string', menu: 'ARM_AXIS', defaultValue: '0' },
            SPD: { type: 'number', defaultValue: 0 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. 手動示教點位與角度回授' },
        {
          opcode: 'armWaypoint',
          blockType: 'command',
          text: '示教點位 [ACTION] 編號[SLOT] 速度[SPD]度/秒',
          arguments: {
            ACTION: { type: 'string', menu: 'ARM_WP', defaultValue: 'save' },
            SLOT: { type: 'number', defaultValue: 1 },
            SPD: { type: 'number', defaultValue: 120 }
          }
        },
        {
          opcode: 'armPlaySeq',
          blockType: 'command',
          text: '連續播放點位 從[START] 到[END] 速度[SPD]度/秒 每步停頓[PAUSE]秒',
          arguments: {
            START: { type: 'number', defaultValue: 1 },
            END: { type: 'number', defaultValue: 4 },
            SPD: { type: 'number', defaultValue: 120 },
            PAUSE: { type: 'number', defaultValue: 0.3 }
          }
        },
        {
          opcode: 'armGetState',
          blockType: 'reporter',
          text: '讀取 [AXIS] 數值 [METRIC]',
          arguments: {
            AXIS: { type: 'string', menu: 'ARM_AXIS', defaultValue: '0' },
            METRIC: { type: 'string', menu: 'ARM_METRIC', defaultValue: 'deg' }
          }
        }
      ],
      menus: {
        ARM_ID: {
          acceptReporters: true,
          items: [
            { text: 'ID 1', value: '1' },
            { text: 'ID 2', value: '2' },
            { text: 'ID 3', value: '3' },
            { text: 'ID 4', value: '4' },
            { text: 'ID 5', value: '5' },
            { text: 'ID 6', value: '6' },
            { text: 'ID 7', value: '7' },
            { text: 'ID 8', value: '8' }
          ]
        },
        ARM_DIR: {
          acceptReporters: true,
          items: [
            { text: '正向 (+1)', value: '1' },
            { text: '反向 (-1)', value: '-1' }
          ]
        },
        ARM_AXIS: {
          acceptReporters: true,
          items: [
            { text: 'J1 底座旋轉', value: '0' },
            { text: 'J2 大臂俯仰', value: '1' },
            { text: 'J3 小臂俯仰', value: '2' },
            { text: 'J4 夾爪/腕部', value: '3' }
          ]
        },
        ARM_HOME: {
          acceptReporters: true,
          items: [
            { text: '四軸同步回原點 (0°)', value: 'go_home' },
            { text: '將目前姿勢設為原點 (0°)', value: 'set_zero' },
            { text: '釋放全部扭力 (手動示教)', value: 'release' },
            { text: '鎖定目前關節姿勢', value: 'hold' },
            { text: '緊急停止全部馬達', value: 'stop' }
          ]
        },
        ARM_GRIP: {
          acceptReporters: true,
          items: [
            { text: '張開 (最大角)', value: 'open' },
            { text: '夾緊 (最小角)', value: 'close' },
            { text: '移至指定角度', value: 'deg' }
          ]
        },
        ARM_MODE: {
          acceptReporters: true,
          items: [
            { text: '移至絕對角度', value: 'abs' },
            { text: '相對旋轉角度', value: 'rel' }
          ]
        },
        ARM_WP: {
          acceptReporters: true,
          items: [
            { text: '記錄目前姿勢至點位', value: 'save' },
            { text: '移動至指定點位', value: 'goto' },
            { text: '清除全部點位', value: 'clear' }
          ]
        },
        ARM_METRIC: {
          acceptReporters: true,
          items: [
            { text: '目前角度 (°)', value: 'deg' },
            { text: '最小軟限位 (°)', value: 'min' },
            { text: '最大軟限位 (°)', value: 'max' },
            { text: '目標角度 (°)', value: 'target' },
            { text: '已記錄點位數', value: 'wp_cnt' }
          ]
        }
      }
    };
  }

  _num(v, def) { return (v !== undefined && v !== null && v !== '') ? Number(v) : def; }

  armInit(args) {
    return this._execRepl(
      `_kb_sb_arm.arm_init(${this._num(args && args.I1, 1)}, ${this._num(args && args.D1, 1)}, ${this._num(args && args.I2, 2)}, ${this._num(args && args.D2, 1)}, ${this._num(args && args.I3, 3)}, ${this._num(args && args.D3, 1)}, ${this._num(args && args.I4, 4)}, ${this._num(args && args.D4, 1)})`,
      false, 4500
    );
  }
  armSetLimits(args) {
    return this._execRepl(
      `_kb_sb_arm.set_limit(${this._num(args && args.AXIS, 0)}, ${this._num(args && args.MIN, -135)}, ${this._num(args && args.MAX, 135)}, ${this._num(args && args.RATIO, 1.0)})`
    );
  }
  armHome(args) {
    return this._execRepl(`_kb_sb_arm.home_act(${this._pyQuote((args && args.ACTION) || 'go_home')})`, false, 6000);
  }
  armGripper(args) {
    return this._execRepl(
      `_kb_sb_arm.grip_act(${this._pyQuote((args && args.ACTION) || 'open')}, ${this._num(args && args.DEG, 45)}, ${this._num(args && args.SPD, 120)})`,
      false, 4500
    );
  }
  armMoveAll(args) {
    return this._execRepl(
      `_kb_sb_arm.move_all(${this._num(args && args.A1, 0)}, ${this._num(args && args.A2, 0)}, ${this._num(args && args.A3, 0)}, ${this._num(args && args.A4, 0)}, ${this._num(args && args.SPD, 120)})`,
      false, 8000
    );
  }
  armMoveAxis(args) {
    return this._execRepl(
      `_kb_sb_arm.move_axis(${this._num(args && args.AXIS, 0)}, ${this._pyQuote((args && args.MODE) || 'abs')}, ${this._num(args && args.DEG, 30)}, ${this._num(args && args.SPD, 120)})`,
      false, 6000
    );
  }
  armSetSpeed(args) {
    return this._execRepl(`_kb_sb_arm.set_spd(${this._num(args && args.AXIS, 0)}, ${this._num(args && args.SPD, 0)})`);
  }
  armWaypoint(args) {
    return this._execRepl(
      `_kb_sb_arm.wp_act(${this._pyQuote((args && args.ACTION) || 'save')}, ${this._num(args && args.SLOT, 1)}, ${this._num(args && args.SPD, 120)})`,
      false, 8000
    );
  }
  armPlaySeq(args) {
    return this._execRepl(
      `_kb_sb_arm.play_seq(${this._num(args && args.START, 1)}, ${this._num(args && args.END, 4)}, ${this._num(args && args.SPD, 120)}, ${this._num(args && args.PAUSE, 0.3)})`,
      false, 25000
    );
  }
  armGetState(args) {
    return this._execRepl(`_kb_sb_arm.get_state(${this._num(args && args.AXIS, 0)}, ${this._pyQuote((args && args.METRIC) || 'deg')})`, true);
  }
}

module.exports = FutureSugarBoxArmExtension;
