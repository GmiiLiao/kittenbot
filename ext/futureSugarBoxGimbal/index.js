/* 未來板 (FutureBoard ESP32) + 方糖盒 (SugarBox) 手持 3軸編碼馬達穩定器擴展插件 v1.0.0
 * 適用：原版未來板 (ESP32, BMA255 加速度計 + QMC5883L 電子羅盤) + 方糖盒 P2/P12 3顆串列編碼馬達 (ID 1~8)
 * 預設 3 軸運動範圍規格 (內建軟限位安全保護，可依機構自由調整)：
 *   - Yaw   (航向軸，接握把) : -160° ~ +160° (共 320°，防排線纏繞)
 *   - Roll  (橫滾軸，中軸)   :  -45° ~  +45° (共  90°，防撞支架)
 *   - Pitch (俯仰軸，接載台) :  -60° ~  +90° (共 150°，俯拍~仰拍)
 * 支援：
 *   1. 未來板裝在「相機載台 (閉迴路推薦)」或「手持握把 (前饋補償)」兩種安裝模式
 *   2. 航向跟隨 (PF) / 三軸全鎖定 (Lock) / 柔和平滑 (POV) / 手動控制 (Free) 四大穩定器模式
 *   3. 線上即時互動 (REPL) 與離線 MicroPython 按需精簡轉碼下載
 */
const EXT_ID = 'futureSugarBoxGimbal';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#1D4ED8"/><circle cx="64" cy="52" r="30" fill="none" stroke="#93C5FD" stroke-width="6"/><rect x="44" y="38" width="40" height="28" rx="6" fill="#FFFFFF"/><circle cx="64" cy="52" r="8" fill="#1E3A8A"/><line x1="64" y1="82" x2="64" y2="112" stroke="#FDE047" stroke-width="10" stroke-linecap="round"/><circle cx="64" cy="82" r="7" fill="#FFFFFF"/></svg>';
const menuIconURI = 'data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg);

const MPY_HEADER = [
  "class _KBSugarBoxGimbal3:",
  " _v=10",
  " def __init__(s):",
  "  s.em=None;s.ids=[1,2,3];s.dirs=[1,1,1];s.rat=[1.0,1.0,1.0]",
  "  s.mn=[-160.0,-45.0,-60.0];s.mx=[160.0,45.0,90.0]",
  "  s.p=[None]*3;s.a=[0.0]*3;s.z=[0.0]*3;s.tg=[0.0,0.0,0.0]",
  "  s.mount='platform';s.mode='pf';s.sm=0.35;s.z_p=s.z_r=s.z_y=0.0",
  "  s.fp=s.fr=s.fy=0.0;s.le=[0.0,0.0,0.0]"
];
const MPY_FOOTER = ["_kb_sb_gimbal=_KBSugarBoxGimbal3()"];
const MPY_METHODS = {
  _w: { deps: [], code: [
    " def _w(s,d):return((float(d)+180.0)%360.0)-180.0"
  ]},
  _cl: { deps: [], code: [
    " def _cl(s,i,deg):return max(s.mn[i],min(s.mx[i],float(deg)))"
  ]},
  _rs: { deps: ['_w'], code: [
    " def _rs(s):",
    "  try:",
    "   from future import sensor as _f",
    "   p=float(_f.pitch());r=float(_f.roll());h=float(_f.heading())%360.0",
    "   return p,r,h",
    "  except Exception:return 0.0,0.0,0.0"
  ]},
  _upd: { deps: ['_w'], code: [
    " def _upd(s):",
    "  if s.em is None:return",
    "  import time",
    "  for i,mid in enumerate(s.ids):",
    "   try:",
    "    pv=s.em.get_position(mid);time.sleep_ms(5)",
    "    if pv is not None:",
    "     pv=float(pv)",
    "     if s.p[i] is None:s.p[i]=pv",
    "     d=pv-s.p[i]",
    "     if abs(d)>180.0:d=s._w(d)",
    "     s.p[i]=pv;s.a[i]+=d*s.dirs[i]",
    "   except Exception:pass"
  ]},
  g_init: { deps: ['_upd', 'g_act'], code: [
    " def g_init(s,i1=1,d1=1,i2=2,d2=1,i3=3,d3=1,mount='platform'):",
    "  import time",
    "  s.ids=[int(i1),int(i2),int(i3)]",
    "  s.dirs=[1 if int(x)>=0 else -1 for x in (d1,d2,d3)]",
    "  s.mount=str(mount);s.p=[None]*3;s.a=[0.0]*3;s.z=[0.0]*3;s.tg=[0.0,0.0,0.0]",
    "  from encoderMotor import EncoderMotor",
    "  s.em=EncoderMotor('P2','P12',timeout_ms=25)",
    "  for mid in s.ids:",
    "   try:s.em.quick_query(mid);time.sleep_ms(8);s.em.set_mode(2,mid);time.sleep_ms(6)",
    "   except Exception:pass",
    "  s.g_act('cal_level')"
  ]},
  set_limit: { deps: [], code: [
    " def set_limit(s,ax,mn,mx,ratio=1.0):",
    "  i=int(ax)",
    "  if 0<=i<3:",
    "   lo,hi=float(mn),float(mx)",
    "   if lo>hi:lo,hi=hi,lo",
    "   s.mn[i]=lo;s.mx[i]=hi;s.rat[i]=max(0.1,float(ratio))"
  ]},
  set_mode: { deps: [], code: [
    " def set_mode(s,mode='pf',smooth=0.35):",
    "  s.mode=str(mode);s.sm=max(0.05,min(0.95,float(smooth)));s.le=[0.0,0.0,0.0]"
  ]},
  set_target: { deps: ['_cl'], code: [
    " def set_target(s,yaw=0,roll=0,pitch=0):",
    "  s.tg=[s._cl(0,yaw),s._cl(1,roll),s._cl(2,pitch)]"
  ]},
  m_deg: { deps: ['_upd'], code: [
    " def m_deg(s,ax,refresh=True):",
    "  if refresh:s._upd()",
    "  i=int(ax)",
    "  return round((s.a[i]-s.z[i])/s.rat[i],2) if 0<=i<3 else 0.0"
  ]},
  move_axis: { deps: ['g_init', '_upd', '_cl', 'm_deg'], code: [
    " def move_axis(s,ax,mode='abs',deg=0,spd=140):",
    "  import time;i=int(ax)",
    "  if not (0<=i<3):return",
    "  if s.em is None:s.g_init()",
    "  s._upd();cur=s.m_deg(i,False)",
    "  t=float(deg) if str(mode)=='abs' else cur+float(deg)",
    "  t=s._cl(i,t);s.tg[i]=t;md=abs(t-cur)*s.rat[i]",
    "  if md<0.3:return",
    "  sp=int(max(20.0,min(450.0,abs(float(spd)))))",
    "  delta=(t-cur)*s.rat[i]*s.dirs[i];mid=s.ids[i]",
    "  try:s.em.set_mode(2,mid);time.sleep_ms(4);s.em.set_position_speed(mid,int(round(delta)),sp);time.sleep_ms(5)",
    "  except Exception:pass",
    "  wt=int((md/float(sp))*1000.0)+150;t0=time.ticks_ms()",
    "  while time.ticks_diff(time.ticks_ms(),t0)<wt:s._upd();time.sleep_ms(12)"
  ]},
  g_act: { deps: ['_upd', '_rs', 'm_deg'], code: [
    " def g_act(s,act='center'):",
    "  import math,time;a=str(act)",
    "  if a=='cal_level':",
    "   sp=sr=sy=cy=0.0",
    "   for _ in range(10):",
    "    p,r,h=s._rs();sp+=p;sr+=r;sy+=math.sin(math.radians(h));cy+=math.cos(math.radians(h));time.sleep_ms(12)",
    "   s.z_p=sp/10.0;s.z_r=sr/10.0;s.z_y=math.degrees(math.atan2(sy,cy))%360.0",
    "   s.fp=s.fr=s.fy=0.0;s.le=[0.0,0.0,0.0]",
    "   s._upd();s.z=[x for x in s.a];s.tg=[0.0,0.0,0.0]",
    "  elif a=='center':",
    "   s.tg=[0.0,0.0,0.0]",
    "   if s.em is not None:",
    "    s._upd()",
    "    for i,mid in enumerate(s.ids):",
    "     cur=s.m_deg(i,False);delta=-cur*s.rat[i]*s.dirs[i]",
    "     if abs(delta)>=0.5:",
    "      try:s.em.set_mode(2,mid);time.sleep_ms(4);s.em.set_position_speed(mid,int(round(delta)),140);time.sleep_ms(5)",
    "      except Exception:pass",
    "  elif a=='stop':",
    "   if s.em is not None:",
    "    for mid in s.ids:s.em.set_speed(mid,0,0);time.sleep_ms(5)",
    "  elif a=='release':",
    "   if s.em is not None:",
    "    for mid in s.ids:",
    "     try:s.em.set_mode(0,mid);time.sleep_ms(5)",
    "     except Exception:s.em.set_speed(mid,0,0);time.sleep_ms(5)"
  ]},
  g_step: { deps: ['g_init', '_upd', '_rs', '_w', '_cl', 'm_deg'], code: [
    " def g_step(s,kp=7.5,kd=1.2):",
    "  import time",
    "  if s.em is None:s.g_init()",
    "  s._upd();p,r,h=s._rs();al=s.sm",
    "  rp=p-s.z_p;rr=r-s.z_r;ry=s._w(h-s.z_y)",
    "  s.fp=s.fp+al*(rp-s.fp);s.fr=s.fr+al*(rr-s.fr);s.fy=s._w(s.fy+al*s._w(ry-s.fy))",
    "  cur=[s.m_deg(i,False) for i in range(3)]",
    "  kpf=float(kp);kdf=float(kd)",
    "  if s.mode=='free':",
    "   errs=[s.tg[i]-cur[i] for i in range(3)]",
    "  elif s.mount=='handle':",
    "   t_y=s.tg[0]-s.fy if s.mode=='lock' else s.tg[0]",
    "   t_r=s.tg[1]-s.fr if s.mode in ('pf','lock') else s.tg[1]-0.4*s.fr",
    "   t_p=s.tg[2]-s.fp if s.mode in ('pf','lock') else s.tg[2]-0.4*s.fp",
    "   tgs=[s._cl(0,t_y),s._cl(1,t_r),s._cl(2,t_p)]",
    "   errs=[tgs[i]-cur[i] for i in range(3)]",
    "  else:",
    "   ey=s._w(s.tg[0]-s.fy) if s.mode=='lock' else (s.tg[0]-cur[0])*0.35",
    "   er=(s.tg[1]-s.fr) if s.mode in ('pf','lock') else (s.tg[1]-s.fr)*0.35",
    "   ep=(s.tg[2]-s.fp) if s.mode in ('pf','lock') else (s.tg[2]-s.fp)*0.35",
    "   errs=[ey,er,ep]",
    "  for i,mid in enumerate(s.ids):",
    "   e=errs[i];de=e-s.le[i];s.le[i]=e",
    "   if abs(e)<0.8:spd=0",
    "   else:",
    "    spd=kpf*e+kdf*de",
    "    if (spd>0 and cur[i]>=s.mx[i]) or (spd<0 and cur[i]<=s.mn[i]):spd=0",
    "    spd=int(max(-420.0,min(420.0,spd))*s.rat[i]*s.dirs[i])",
    "   s.em.set_speed(mid,spd,0);time.sleep_ms(4)"
  ]},
  get_state: { deps: ['_rs', '_w', 'm_deg'], code: [
    " def get_state(s,m='s_pitch'):",
    "  k=str(m)",
    "  if k=='m_yaw':return s.m_deg(0,True)",
    "  if k=='m_roll':return s.m_deg(1,True)",
    "  if k=='m_pitch':return s.m_deg(2,True)",
    "  p,r,h=s._rs()",
    "  if k=='s_pitch':return round(p-s.z_p,2)",
    "  if k=='s_roll':return round(r-s.z_r,2)",
    "  if k=='s_yaw':return round(s._w(h-s.z_y),2)",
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

class FutureSugarBoxGimbalExtension {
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
            b.svgPath_.setAttribute('fill', b.colour_ || '#2563EB');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#1E40AF');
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
    gen.definitions_['import_math'] = 'import math';
    gen.definitions_['import_time'] = 'import time';
    gen.definitions_['kb_sugarbox_gimbal3_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['G_ID', 'G_DIR', 'G_MOUNT', 'G_AXIS', 'G_MODE', 'G_ACT', 'G_MVMODE', 'G_METRIC'];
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

    regCmd('gimbalInit', ['g_init'], (g, b) => `_kb_sb_gimbal.g_init(${this._getNumArg(g, b, 'I1', 1)}, ${this._getNumArg(g, b, 'D1', 1)}, ${this._getNumArg(g, b, 'I2', 2)}, ${this._getNumArg(g, b, 'D2', 1)}, ${this._getNumArg(g, b, 'I3', 3)}, ${this._getNumArg(g, b, 'D3', 1)}, ${this._getStrArg(g, b, 'MOUNT', 'platform')})`);
    regCmd('gimbalSetLimits', ['set_limit'], (g, b) => `_kb_sb_gimbal.set_limit(${this._getNumArg(g, b, 'AXIS', 0)}, ${this._getNumArg(g, b, 'MIN', -160)}, ${this._getNumArg(g, b, 'MAX', 160)}, ${this._getNumArg(g, b, 'RATIO', 1.0)})`);
    regCmd('gimbalSetMode', ['set_mode'], (g, b) => `_kb_sb_gimbal.set_mode(${this._getStrArg(g, b, 'MODE', 'pf')}, ${this._getNumArg(g, b, 'SMOOTH', 0.35)})`);
    regCmd('gimbalAction', ['g_act'], (g, b) => `_kb_sb_gimbal.g_act(${this._getStrArg(g, b, 'ACTION', 'center')})`);

    regCmd('gimbalStep', ['g_step'], (g, b) => `_kb_sb_gimbal.g_step(${this._getNumArg(g, b, 'KP', 7.5)}, ${this._getNumArg(g, b, 'KD', 1.2)})`);
    regCmd('gimbalSetTarget', ['set_target'], (g, b) => `_kb_sb_gimbal.set_target(${this._getNumArg(g, b, 'YAW', 0)}, ${this._getNumArg(g, b, 'ROLL', 0)}, ${this._getNumArg(g, b, 'PITCH', 0)})`);
    regCmd('gimbalMoveAxis', ['move_axis'], (g, b) => `_kb_sb_gimbal.move_axis(${this._getNumArg(g, b, 'AXIS', 2)}, ${this._getStrArg(g, b, 'MODE', 'abs')}, ${this._getNumArg(g, b, 'DEG', 0)}, ${this._getNumArg(g, b, 'SPD', 140)})`);

    regRep('gimbalGetState', ['get_state'], (g, b) => `_kb_sb_gimbal.get_state(${this._getStrArg(g, b, 'METRIC', 's_pitch')})`);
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
        const check = await board.repl.execLine("print('$tmp=', getattr(globals().get('_kb_sb_gimbal'), '_v', 0)==10)\r\n", 2000);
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
      console.warn('[futureSugarBoxGimbal REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: '方糖盒3軸穩定器',
      masterExt: 'futureboard@kext',
      color1: '#2563EB',
      color2: '#1D4ED8',
      color3: '#1E40AF',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. 手持 3軸穩定器初始化與運動範圍保護 (電機 ID 1~8)' },
        {
          opcode: 'gimbalInit',
          blockType: 'command',
          text: '初始化 3軸穩定器 Yaw[I1]([D1]) Roll[I2]([D2]) Pitch[I3]([D3]) 未來板裝於[MOUNT]',
          arguments: {
            I1: { type: 'string', menu: 'G_ID', defaultValue: '1' },
            D1: { type: 'string', menu: 'G_DIR', defaultValue: '1' },
            I2: { type: 'string', menu: 'G_ID', defaultValue: '2' },
            D2: { type: 'string', menu: 'G_DIR', defaultValue: '1' },
            I3: { type: 'string', menu: 'G_ID', defaultValue: '3' },
            D3: { type: 'string', menu: 'G_DIR', defaultValue: '1' },
            MOUNT: { type: 'string', menu: 'G_MOUNT', defaultValue: 'platform' }
          }
        },
        {
          opcode: 'gimbalSetLimits',
          blockType: 'command',
          text: '設定 [AXIS] 軟限位 最小[MIN]° 最大[MAX]° 減速比[RATIO]',
          arguments: {
            AXIS: { type: 'string', menu: 'G_AXIS', defaultValue: '0' },
            MIN: { type: 'number', defaultValue: -160 },
            MAX: { type: 'number', defaultValue: 160 },
            RATIO: { type: 'number', defaultValue: 1.0 }
          }
        },
        {
          opcode: 'gimbalSetMode',
          blockType: 'command',
          text: '穩定器模式 [MODE] 濾波平滑度[SMOOTH] (0.1~0.9)',
          arguments: {
            MODE: { type: 'string', menu: 'G_MODE', defaultValue: 'pf' },
            SMOOTH: { type: 'number', defaultValue: 0.35 }
          }
        },
        {
          opcode: 'gimbalAction',
          blockType: 'command',
          text: '穩定器操作 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'G_ACT', defaultValue: 'center' }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. 自動穩像控制與手動運鏡' },
        {
          opcode: 'gimbalStep',
          blockType: 'command',
          text: '執行 3軸自穩控制 (放入重複迴圈) 靈敏度Kp[KP] 阻尼Kd[KD]',
          arguments: {
            KP: { type: 'number', defaultValue: 7.5 },
            KD: { type: 'number', defaultValue: 1.2 }
          }
        },
        {
          opcode: 'gimbalSetTarget',
          blockType: 'command',
          text: '設定雲台目標姿態 Yaw[YAW]° Roll[ROLL]° Pitch[PITCH]°',
          arguments: {
            YAW: { type: 'number', defaultValue: 0 },
            ROLL: { type: 'number', defaultValue: 0 },
            PITCH: { type: 'number', defaultValue: 0 }
          }
        },
        {
          opcode: 'gimbalMoveAxis',
          blockType: 'command',
          text: '手動轉動 [AXIS] [MODE] [DEG]° 速度[SPD]度/秒',
          arguments: {
            AXIS: { type: 'string', menu: 'G_AXIS', defaultValue: '2' },
            MODE: { type: 'string', menu: 'G_MVMODE', defaultValue: 'abs' },
            DEG: { type: 'number', defaultValue: 0 },
            SPD: { type: 'number', defaultValue: 140 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. 姿態與馬達角度回授' },
        {
          opcode: 'gimbalGetState',
          blockType: 'reporter',
          text: '讀取穩定器數值 [METRIC]',
          arguments: {
            METRIC: { type: 'string', menu: 'G_METRIC', defaultValue: 's_pitch' }
          }
        }
      ],
      menus: {
        G_ID: {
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
        G_DIR: {
          acceptReporters: true,
          items: [
            { text: '正向 (+1)', value: '1' },
            { text: '反向 (-1)', value: '-1' }
          ]
        },
        G_MOUNT: {
          acceptReporters: true,
          items: [
            { text: '相機載台 (閉迴路推薦)', value: 'platform' },
            { text: '手持握把 (前饋補償)', value: 'handle' }
          ]
        },
        G_AXIS: {
          acceptReporters: true,
          items: [
            { text: 'Yaw 航向軸', value: '0' },
            { text: 'Roll 橫滾軸', value: '1' },
            { text: 'Pitch 俯仰軸', value: '2' }
          ]
        },
        G_MODE: {
          acceptReporters: true,
          items: [
            { text: '航向跟隨 (PF - 鎖Roll/Pitch)', value: 'pf' },
            { text: '三軸全鎖定 (Lock)', value: 'lock' },
            { text: '柔和平滑跟隨 (POV)', value: 'pov' },
            { text: '手動雲台 (Free - 暫停自穩)', value: 'free' }
          ]
        },
        G_ACT: {
          acceptReporters: true,
          items: [
            { text: '三軸快速回正 (0,0,0)', value: 'center' },
            { text: '水平校準並設為原點', value: 'cal_level' },
            { text: '釋放全部扭力 (調重心平衡)', value: 'release' },
            { text: '停止全部馬達', value: 'stop' }
          ]
        },
        G_MVMODE: {
          acceptReporters: true,
          items: [
            { text: '移至絕對角度', value: 'abs' },
            { text: '相對微調角度', value: 'rel' }
          ]
        },
        G_METRIC: {
          acceptReporters: true,
          items: [
            { text: '感測器 Pitch 俯仰角 (°)', value: 's_pitch' },
            { text: '感測器 Roll 橫滾角 (°)', value: 's_roll' },
            { text: '感測器 Yaw 相對方位 (°)', value: 's_yaw' },
            { text: 'Yaw 馬達角度 (°)', value: 'm_yaw' },
            { text: 'Roll 馬達角度 (°)', value: 'm_roll' },
            { text: 'Pitch 馬達角度 (°)', value: 'm_pitch' }
          ]
        }
      }
    };
  }

  _num(v, def) { return (v !== undefined && v !== null && v !== '') ? Number(v) : def; }

  gimbalInit(args) {
    return this._execRepl(
      `_kb_sb_gimbal.g_init(${this._num(args && args.I1, 1)}, ${this._num(args && args.D1, 1)}, ${this._num(args && args.I2, 2)}, ${this._num(args && args.D2, 1)}, ${this._num(args && args.I3, 3)}, ${this._num(args && args.D3, 1)}, ${this._pyQuote((args && args.MOUNT) || 'platform')})`,
      false, 4500
    );
  }
  gimbalSetLimits(args) {
    return this._execRepl(
      `_kb_sb_gimbal.set_limit(${this._num(args && args.AXIS, 0)}, ${this._num(args && args.MIN, -160)}, ${this._num(args && args.MAX, 160)}, ${this._num(args && args.RATIO, 1.0)})`
    );
  }
  gimbalSetMode(args) {
    return this._execRepl(
      `_kb_sb_gimbal.set_mode(${this._pyQuote((args && args.MODE) || 'pf')}, ${this._num(args && args.SMOOTH, 0.35)})`
    );
  }
  gimbalAction(args) {
    return this._execRepl(`_kb_sb_gimbal.g_act(${this._pyQuote((args && args.ACTION) || 'center')})`, false, 5000);
  }
  gimbalStep(args) {
    return this._execRepl(`_kb_sb_gimbal.g_step(${this._num(args && args.KP, 7.5)}, ${this._num(args && args.KD, 1.2)})`);
  }
  gimbalSetTarget(args) {
    return this._execRepl(
      `_kb_sb_gimbal.set_target(${this._num(args && args.YAW, 0)}, ${this._num(args && args.ROLL, 0)}, ${this._num(args && args.PITCH, 0)})`
    );
  }
  gimbalMoveAxis(args) {
    return this._execRepl(
      `_kb_sb_gimbal.move_axis(${this._num(args && args.AXIS, 2)}, ${this._pyQuote((args && args.MODE) || 'abs')}, ${this._num(args && args.DEG, 0)}, ${this._num(args && args.SPD, 140)})`,
      false, 5000
    );
  }
  gimbalGetState(args) {
    return this._execRepl(`_kb_sb_gimbal.get_state(${this._pyQuote((args && args.METRIC) || 's_pitch')})`, true);
  }
}

module.exports = FutureSugarBoxGimbalExtension;
