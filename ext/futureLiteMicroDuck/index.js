/* 未來板 Lite AI (futureboard-lite-mpy, ESP32-S3, 板載 6軸IMU SC7I22) + 串列編碼馬達 (ID 1~8)
 * 仿 MicroDuck 雙足小鴨機器人擴展插件 v1.0.0
 * 支援兩種構型 (預設皆內建各軸軟限位安全保護，且每軸可獨立調整 ID 1~8、方向與限位)：
 *   構型 A — 8軸雙足 (leg8, 左腿 ID 1~4, 右腿 ID 5~8)：
 *     J1 左髖側擺 (-30°~+30°) | J2 左髖前後 (-45°~+60°) | J3 左膝蓋 (0°~+85°) | J4 左腳踝 (-35°~+35°)
 *     J5 右髖側擺 (-30°~+30°) | J6 右髖前後 (-45°~+60°) | J7 右膝蓋 (0°~+85°) | J8 右腳踝 (-35°~+35°)
 *   構型 B — 6軸雙足 + 2軸頭部 (leg6_head2, 左腿 ID 1~3, 右腿 ID 4~6, 頭 ID 7~8)：
 *     J1 左髖側擺 | J2 左髖前後 | J3 左膝蓋 | J4 右髖側擺 | J5 右髖前後 | J6 右膝蓋
 *     J7 頭部點頭 (-35°~+35°) | J8 頭部左右搖頭 (-60°~+60°)
 * 支援線上即時互動 (REPL) 與離線 MicroPython 按需精簡轉碼下載。
 */
const EXT_ID = 'futureLiteMicroDuck';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#D97706"/><circle cx="58" cy="52" r="28" fill="#FEF08A"/><ellipse cx="90" cy="56" rx="18" ry="10" fill="#FB923C"/><circle cx="64" cy="44" r="5" fill="#1E293B"/><rect x="38" y="80" width="12" height="24" rx="5" fill="#FB923C"/><rect x="66" y="80" width="12" height="24" rx="5" fill="#FB923C"/><rect x="32" y="100" width="22" height="8" rx="4" fill="#FDE047"/><rect x="60" y="100" width="22" height="8" rx="4" fill="#FDE047"/></svg>';
const menuIconURI = 'data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg);

const MPY_HEADER = [
  "class _KBLiteMicroDuck:",
  " _v=10",
  " def __init__(s):",
  "  s.m=s.imu=None;s.lay='leg8';s.ids=[1,2,3,4,5,6,7,8];s.dirs=[1,1,1,1,-1,-1,-1,-1]",
  "  s.mn=[-30.0,-45.0,0.0,-35.0,-30.0,-45.0,0.0,-35.0]",
  "  s.mx=[30.0,60.0,85.0,35.0,30.0,60.0,85.0,35.0]",
  "  s.p=[None]*8;s.a=[0.0]*8;s.z=[0.0]*8;s.tg=[0.0]*8;s.kf={}",
  "  s.st=22.0;s.lf=28.0;s.sw=14.0;s.per=0.7"
];
const MPY_FOOTER = ["_kb_duck=_KBLiteMicroDuck()"];
const MPY_METHODS = {
  _w: { deps: [], code: [
    " def _w(s,d):return((float(d)+180.0)%360.0)-180.0"
  ]},
  _cl: { deps: [], code: [
    " def _cl(s,i,deg):return max(s.mn[i],min(s.mx[i],float(deg)))"
  ]},
  _eimu: { deps: [], code: [
    " def _eimu(s):",
    "  if s.imu is None:",
    "   try:from sensor import IMU;s.imu=IMU()",
    "   except Exception:pass",
    "  return s.imu"
  ]},
  _upd: { deps: ['_w'], code: [
    " def _upd(s):",
    "  if s.m is None:return",
    "  import time",
    "  for i,mid in enumerate(s.ids):",
    "   if mid<=0:continue",
    "   try:",
    "    pv=s.m.get_position(mid);time.sleep_ms(4)",
    "    if pv is not None:",
    "     pv=float(pv)",
    "     if s.p[i] is None:s.p[i]=pv",
    "     d=pv-s.p[i]",
    "     if abs(d)>180.0:d=s._w(d)",
    "     s.p[i]=pv;s.a[i]+=d*s.dirs[i]",
    "   except Exception:pass"
  ]},
  d_init: { deps: ['_eimu', '_upd'], code: [
    " def d_init(s,uart='uart0',lay='leg8',ld=1,rd=-1):",
    "  from machine import Pin;from encoderMotor import EncoderMotor;import time",
    "  if uart=='uart0':Pin(43,Pin.IN,Pin.PULL_UP);Pin(44,Pin.OUT)",
    "  s.m=EncoderMotor(uart);s.lay=str(lay)",
    "  l=1 if int(ld)>=0 else -1;r=1 if int(rd)>=0 else -1",
    "  s.ids=[1,2,3,4,5,6,7,8]",
    "  if s.lay=='leg6_head2':",
    "   s.dirs=[l,l,l,r,r,r,1,1]",
    "   s.mn=[-30.0,-45.0,0.0,-30.0,-45.0,0.0,-35.0,-60.0]",
    "   s.mx=[30.0,60.0,85.0,30.0,60.0,85.0,35.0,60.0]",
    "  else:",
    "   s.dirs=[l,l,l,l,r,r,r,r]",
    "   s.mn=[-30.0,-45.0,0.0,-35.0,-30.0,-45.0,0.0,-35.0]",
    "   s.mx=[30.0,60.0,85.0,35.0,30.0,60.0,85.0,35.0]",
    "  for mid in s.ids:",
    "   try:s.m.set_mode(2,mid);time.sleep_ms(5)",
    "   except Exception:",
    "    try:s.m.set_mode(2);time.sleep_ms(5)",
    "    except Exception:pass",
    "  imu=s._eimu()",
    "  if imu is not None:",
    "   try:imu.calibrate();imu.reset_yaw()",
    "   except Exception:pass",
    "  s.p=[None]*8;s.a=[0.0]*8;s._upd();s.z=[x for x in s.a];s.tg=[0.0]*8"
  ]},
  set_joint: { deps: [], code: [
    " def set_joint(s,j,mid,d,mn,mx):",
    "  i=int(j)",
    "  if 0<=i<8:",
    "   lo,hi=float(mn),float(mx)",
    "   if lo>hi:lo,hi=hi,lo",
    "   s.ids[i]=int(mid);s.dirs[i]=1 if int(d)>=0 else -1;s.mn[i]=lo;s.mx[i]=hi"
  ]},
  set_gait: { deps: [], code: [
    " def set_gait(s,stride=22,lift=28,sway=14,period=0.7):",
    "  s.st=max(5.0,min(45.0,float(stride)));s.lf=max(5.0,min(55.0,float(lift)))",
    "  s.sw=max(3.0,min(28.0,float(sway)));s.per=max(0.25,min(2.5,float(period)))"
  ]},
  j_deg: { deps: ['_upd'], code: [
    " def j_deg(s,j,refresh=True):",
    "  if refresh:s._upd()",
    "  i=int(j)",
    "  return round(s.a[i]-s.z[i],2) if 0<=i<8 else 0.0"
  ]},
  move_all: { deps: ['d_init', '_upd', '_cl', 'j_deg'], code: [
    " def move_all(s,ang,spd=160):",
    "  import time",
    "  if s.m is None:s.d_init()",
    "  s._upd();sp=max(25.0,min(450.0,abs(float(spd))))",
    "  tgs=[s._cl(i,ang[i]) for i in range(8)]",
    "  cur=[s.j_deg(i,False) for i in range(8)]",
    "  md=[abs(tgs[i]-cur[i]) if s.ids[i]>0 else 0.0 for i in range(8)]",
    "  mx=max(md)",
    "  if mx<0.4:return",
    "  for i,mid in enumerate(s.ids):",
    "   s.tg[i]=tgs[i]",
    "   if mid>0 and md[i]>=0.4:",
    "    delta=(tgs[i]-cur[i])*s.dirs[i];v=int(max(20.0,sp*(md[i]/mx)))",
    "    try:s.m.set_mode(2,mid);time.sleep_ms(3);s.m.set_position_speed(mid,int(round(delta)),v);time.sleep_ms(4)",
    "    except Exception:pass",
    "  wt=int((mx/sp)*1000.0)+140;t0=time.ticks_ms()",
    "  while time.ticks_diff(time.ticks_ms(),t0)<wt:s._upd();time.sleep_ms(12)"
  ]},
  move_joint: { deps: ['d_init', '_upd', '_cl', 'j_deg'], code: [
    " def move_joint(s,j,mode='abs',deg=0,spd=160):",
    "  import time;i=int(j)",
    "  if not (0<=i<8) or s.ids[i]<=0:return",
    "  if s.m is None:s.d_init()",
    "  s._upd();cur=s.j_deg(i,False)",
    "  t=float(deg) if str(mode)=='abs' else cur+float(deg)",
    "  t=s._cl(i,t);s.tg[i]=t;md=abs(t-cur)",
    "  if md<0.4:return",
    "  sp=int(max(25.0,min(450.0,abs(float(spd)))))",
    "  delta=(t-cur)*s.dirs[i];mid=s.ids[i]",
    "  try:s.m.set_mode(2,mid);time.sleep_ms(3);s.m.set_position_speed(mid,int(round(delta)),sp);time.sleep_ms(4)",
    "  except Exception:pass",
    "  wt=int((md/float(sp))*1000.0)+140;t0=time.ticks_ms()",
    "  while time.ticks_diff(time.ticks_ms(),t0)<wt:s._upd();time.sleep_ms(12)"
  ]},
  _pose_vec: { deps: [], code: [
    " def _pose_vec(s,lr,lp,lk,la,rr,rp,rk,ra,hp=0,hy=0):",
    "  if s.lay=='leg6_head2':return [lr,lp,lk,rr,rp,rk,hp,hy]",
    "  return [lr,lp,lk,la,rr,rp,rk,ra]"
  ]},
  pose_act: { deps: ['d_init', '_upd', 'move_all', '_pose_vec'], code: [
    " def pose_act(s,act='stand'):",
    "  import time;a=str(act)",
    "  if s.m is None:s.d_init()",
    "  if a=='stand':s.move_all(s._pose_vec(0,15,30,-15,0,15,30,-15,0,0),140)",
    "  elif a=='crouch':s.move_all(s._pose_vec(0,30,60,-30,0,30,60,-30,10,0),140)",
    "  elif a=='zero':s.move_all([0]*8,140)",
    "  elif a=='set_zero':s._upd();s.z=[x for x in s.a];s.tg=[0.0]*8",
    "  elif a=='stop':",
    "   for mid in s.ids:",
    "    if mid>0:s.m.set_speed(mid,0,0);time.sleep_ms(4)",
    "  elif a=='release':",
    "   for mid in s.ids:",
    "    if mid>0:",
    "     try:s.m.set_mode(0,mid);time.sleep_ms(4)",
    "     except Exception:s.m.set_speed(mid,0,0);time.sleep_ms(4)"
  ]},
  walk: { deps: ['move_all', 'pose_act', '_pose_vec'], code: [
    " def walk(s,act='fwd',steps=2,spd=180):",
    "  import time;a=str(act);n=max(1,int(steps));sp=float(spd)",
    "  st,lf,sw=s.st,s.lf,s.sw;hp=15.0;kn=30.0",
    "  if a in ('fwd','bwd'):",
    "   sg=1.0 if a=='fwd' else -1.0",
    "   for _ in range(n):",
    "    s.move_all(s._pose_vec(sw,hp,kn,-hp,sw,hp,kn,-hp,0,10),sp)",
    "    s.move_all(s._pose_vec(sw,hp+st*sg,kn+lf,-(hp+st*sg)*0.5,sw,hp-st*0.4*sg,kn,-hp,0,10),sp)",
    "    s.move_all(s._pose_vec(-sw,hp,kn,-hp,-sw,hp,kn,-hp,0,-10),sp)",
    "    s.move_all(s._pose_vec(-sw,hp-st*0.4*sg,kn,-hp,-sw,hp+st*sg,kn+lf,-(hp+st*sg)*0.5,0,-10),sp)",
    "   s.pose_act('stand')",
    "  elif a in ('left','right'):",
    "   sg=1.0 if a=='right' else -1.0",
    "   for _ in range(n):",
    "    s.move_all(s._pose_vec(sw,hp+st*0.6*sg,kn+lf,-hp,sw,hp-st*0.6*sg,kn,-hp,0,20*sg),sp)",
    "    s.move_all(s._pose_vec(-sw,hp-st*0.6*sg,kn,-hp,-sw,hp+st*0.6*sg,kn+lf,-hp,0,-20*sg),sp)",
    "   s.pose_act('stand')",
    "  elif a=='waddle':",
    "   for _ in range(n):",
    "    s.move_all(s._pose_vec(sw,hp,kn,-hp,sw,hp,kn,-hp,10,25),sp)",
    "    s.move_all(s._pose_vec(-sw,hp,kn,-hp,-sw,hp,kn,-hp,-10,-25),sp)",
    "   s.pose_act('stand')",
    "  elif a=='nod':",
    "   for _ in range(n):",
    "    if s.lay=='leg6_head2':",
    "     s.move_all(s._pose_vec(0,hp,kn,0,0,hp,kn,0,25,0),sp)",
    "     s.move_all(s._pose_vec(0,hp,kn,0,0,hp,kn,0,-15,0),sp)",
    "    else:",
    "     s.move_all(s._pose_vec(0,hp+20,kn+10,-hp,0,hp+20,kn+10,-hp),sp)",
    "     s.pose_act('stand')",
    "  elif a=='lift_l':",
    "   s.move_all(s._pose_vec(sw*1.2,hp,kn,-hp,sw*1.2,hp,kn,-hp,0,15),sp)",
    "   s.move_all(s._pose_vec(sw*1.2,hp+20,kn+lf,-hp,sw*1.2,hp,kn,-hp,0,15),sp)",
    "  elif a=='lift_r':",
    "   s.move_all(s._pose_vec(-sw*1.2,hp,kn,-hp,-sw*1.2,hp,kn,-hp,0,-15),sp)",
    "   s.move_all(s._pose_vec(-sw*1.2,hp,kn,-hp,-sw*1.2,hp+20,kn+lf,-hp,0,-15),sp)"
  ]},
  bal_step: { deps: ['_eimu', 'move_all', '_pose_vec'], code: [
    " def bal_step(s,kpp=0.8,kpr=0.8):",
    "  imu=s._eimu()",
    "  if imu is None:return",
    "  imu.update();p=float(imu.pitch());r=float(imu.roll())",
    "  if abs(p)<1.5 and abs(r)<1.5:return",
    "  cp=max(-15.0,min(15.0,-p*float(kpp)));cr=max(-15.0,min(15.0,-r*float(kpr)))",
    "  s.move_all(s._pose_vec(cr,15.0+cp,30.0,-15.0-cp,cr,15.0+cp,30.0,-15.0-cp,0,0),180)"
  ]},
  kf_act: { deps: ['j_deg', 'move_all'], code: [
    " def kf_act(s,act='save',slot=1,spd=160):",
    "  import time;a=str(act);k=int(slot)",
    "  if a=='save':s.kf[k]=[s.j_deg(i,True) for i in range(8)]",
    "  elif a=='goto' and k in s.kf:s.move_all(s.kf[k],spd)",
    "  elif a=='play_all':",
    "   for kk in sorted(s.kf.keys()):s.move_all(s.kf[kk],spd);time.sleep_ms(200)",
    "  elif a=='clear':s.kf={}"
  ]},
  get_state: { deps: ['j_deg', '_eimu'], code: [
    " def get_state(s,m='j_deg',j=0):",
    "  k=str(m)",
    "  if k=='j_deg':return s.j_deg(int(j),True)",
    "  if k=='kf_cnt':return len(s.kf)",
    "  imu=s._eimu()",
    "  if imu is None:return 0.0",
    "  imu.update()",
    "  if k=='imu_pitch':return round(float(imu.pitch()),2)",
    "  if k=='imu_roll':return round(float(imu.roll()),2)",
    "  if k=='imu_yaw':return round(float(imu.yaw()),2)",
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

class FutureLiteMicroDuckExtension {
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
        bi.masterExt = 'futureboard-lite-mpy';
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
    gen.definitions_['kb_lite_microduck_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['D_UART', 'D_LAY', 'D_DIR', 'D_ID', 'D_JOINT', 'D_POSE', 'D_WALK', 'D_MODE', 'D_KF', 'D_METRIC'];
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

    regCmd('duckInit', ['d_init'], (g, b) => `_kb_duck.d_init(${this._getStrArg(g, b, 'UART', 'uart0')}, ${this._getStrArg(g, b, 'LAYOUT', 'leg8')}, ${this._getNumArg(g, b, 'L_DIR', 1)}, ${this._getNumArg(g, b, 'R_DIR', -1)})`);
    regCmd('duckSetJoint', ['set_joint'], (g, b) => `_kb_duck.set_joint(${this._getNumArg(g, b, 'JOINT', 0)}, ${this._getNumArg(g, b, 'ID', 1)}, ${this._getNumArg(g, b, 'DIR', 1)}, ${this._getNumArg(g, b, 'MIN', -30)}, ${this._getNumArg(g, b, 'MAX', 30)})`);
    regCmd('duckPoseAction', ['pose_act'], (g, b) => `_kb_duck.pose_act(${this._getStrArg(g, b, 'ACTION', 'stand')})`);
    regCmd('duckGaitParams', ['set_gait'], (g, b) => `_kb_duck.set_gait(${this._getNumArg(g, b, 'STRIDE', 22)}, ${this._getNumArg(g, b, 'LIFT', 28)}, ${this._getNumArg(g, b, 'SWAY', 14)}, ${this._getNumArg(g, b, 'PERIOD', 0.7)})`);

    regCmd('duckWalk', ['walk'], (g, b) => `_kb_duck.walk(${this._getStrArg(g, b, 'ACTION', 'fwd')}, ${this._getNumArg(g, b, 'STEPS', 2)}, ${this._getNumArg(g, b, 'SPD', 180)})`);
    regCmd('duckBalanceStep', ['bal_step'], (g, b) => `_kb_duck.bal_step(${this._getNumArg(g, b, 'KPP', 0.8)}, ${this._getNumArg(g, b, 'KPR', 0.8)})`);
    regCmd('duckMoveJoint', ['move_joint'], (g, b) => `_kb_duck.move_joint(${this._getNumArg(g, b, 'JOINT', 0)}, ${this._getStrArg(g, b, 'MODE', 'abs')}, ${this._getNumArg(g, b, 'DEG', 15)}, ${this._getNumArg(g, b, 'SPD', 160)})`);

    regCmd('duckMoveAll', ['move_all'], (g, b) => `_kb_duck.move_all([${this._getNumArg(g, b, 'A1', 0)}, ${this._getNumArg(g, b, 'A2', 15)}, ${this._getNumArg(g, b, 'A3', 30)}, ${this._getNumArg(g, b, 'A4', -15)}, ${this._getNumArg(g, b, 'A5', 0)}, ${this._getNumArg(g, b, 'A6', 15)}, ${this._getNumArg(g, b, 'A7', 30)}, ${this._getNumArg(g, b, 'A8', -15)}], ${this._getNumArg(g, b, 'SPD', 160)})`);
    regCmd('duckKeyframe', ['kf_act'], (g, b) => `_kb_duck.kf_act(${this._getStrArg(g, b, 'ACTION', 'save')}, ${this._getNumArg(g, b, 'SLOT', 1)}, ${this._getNumArg(g, b, 'SPD', 160)})`);
    regRep('duckGetState', ['get_state'], (g, b) => `_kb_duck.get_state(${this._getStrArg(g, b, 'METRIC', 'j_deg')}, ${this._getNumArg(g, b, 'JOINT', 0)})`);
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
        for (const k of ['futureboard-lite-mpy', 'futureboardlite', 'FutureBoardLite', ...keys]) {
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

  async _execRepl(pyLine, isReporter = false, timeout = 6000) {
    const board = this._getConnectedBoard();
    if (!board) return isReporter ? 0 : undefined;
    try {
      if (board.repl) {
        const check = await board.repl.execLine("print('$tmp=', getattr(globals().get('_kb_duck'), '_v', 0)==10)\r\n", 2000);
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
      console.warn('[futureLiteMicroDuck REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: 'LiteAI仿MicroDuck',
      masterExt: 'futureboard-lite-mpy',
      color1: '#F59E0B',
      color2: '#D97706',
      color3: '#B45309',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. 仿 MicroDuck 初始化與關節軟限位規格 (電機 ID 1~15)' },
        {
          opcode: 'duckInit',
          blockType: 'command',
          text: '初始化 仿MicroDuck 串口[UART] 構型[LAYOUT] 左側方向[L_DIR] 右側方向[R_DIR]',
          arguments: {
            UART: { type: 'string', menu: 'D_UART', defaultValue: 'uart0' },
            LAYOUT: { type: 'string', menu: 'D_LAY', defaultValue: 'leg8' },
            L_DIR: { type: 'string', menu: 'D_DIR', defaultValue: '1' },
            R_DIR: { type: 'string', menu: 'D_DIR', defaultValue: '-1' }
          }
        },
        {
          opcode: 'duckSetJoint',
          blockType: 'command',
          text: '獨立設定關節 [JOINT] 馬達[ID] 方向[DIR] 軟限位 最小[MIN]° 最大[MAX]°',
          arguments: {
            JOINT: { type: 'string', menu: 'D_JOINT', defaultValue: '0' },
            ID: { type: 'string', menu: 'D_ID', defaultValue: '1' },
            DIR: { type: 'string', menu: 'D_DIR', defaultValue: '1' },
            MIN: { type: 'number', defaultValue: -30 },
            MAX: { type: 'number', defaultValue: 30 }
          }
        },
        {
          opcode: 'duckPoseAction',
          blockType: 'command',
          text: '小鴨姿態與扭力 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'D_POSE', defaultValue: 'stand' }
          }
        },
        {
          opcode: 'duckGaitParams',
          blockType: 'command',
          text: '設定步態參數 步幅[STRIDE]° 抬腳[LIFT]° 重心側移[SWAY]° 週期[PERIOD]秒',
          arguments: {
            STRIDE: { type: 'number', defaultValue: 22 },
            LIFT: { type: 'number', defaultValue: 28 },
            SWAY: { type: 'number', defaultValue: 14 },
            PERIOD: { type: 'number', defaultValue: 0.7 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. 雙足步態行走、賣萌動作與 6軸IMU 自平衡' },
        {
          opcode: 'duckWalk',
          blockType: 'command',
          text: '小鴨動作 [ACTION] 次數/步數[STEPS] 速度[SPD]度/秒',
          arguments: {
            ACTION: { type: 'string', menu: 'D_WALK', defaultValue: 'fwd' },
            STEPS: { type: 'number', defaultValue: 2 },
            SPD: { type: 'number', defaultValue: 180 }
          }
        },
        {
          opcode: 'duckBalanceStep',
          blockType: 'command',
          text: '執行 6軸IMU 雙足自平衡微調 (放入重複迴圈) 俯仰Kp[KPP] 側傾Kp[KPR]',
          arguments: {
            KPP: { type: 'number', defaultValue: 0.8 },
            KPR: { type: 'number', defaultValue: 0.8 }
          }
        },
        {
          opcode: 'duckMoveJoint',
          blockType: 'command',
          text: '單關節控制 [JOINT] [MODE] [DEG]° 速度[SPD]度/秒',
          arguments: {
            JOINT: { type: 'string', menu: 'D_JOINT', defaultValue: '0' },
            MODE: { type: 'string', menu: 'D_MODE', defaultValue: 'abs' },
            DEG: { type: 'number', defaultValue: 15 },
            SPD: { type: 'number', defaultValue: 160 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. 八軸同步姿態、示教影格與狀態回授' },
        {
          opcode: 'duckMoveAll',
          blockType: 'command',
          text: '八軸同步姿態 J1[A1] J2[A2] J3[A3] J4[A4] J5[A5] J6[A6] J7[A7] J8[A8] 速度[SPD]',
          arguments: {
            A1: { type: 'number', defaultValue: 0 },
            A2: { type: 'number', defaultValue: 15 },
            A3: { type: 'number', defaultValue: 30 },
            A4: { type: 'number', defaultValue: -15 },
            A5: { type: 'number', defaultValue: 0 },
            A6: { type: 'number', defaultValue: 15 },
            A7: { type: 'number', defaultValue: 30 },
            A8: { type: 'number', defaultValue: -15 },
            SPD: { type: 'number', defaultValue: 160 }
          }
        },
        {
          opcode: 'duckKeyframe',
          blockType: 'command',
          text: '示教動作影格 [ACTION] 編號[SLOT] 速度[SPD]度/秒',
          arguments: {
            ACTION: { type: 'string', menu: 'D_KF', defaultValue: 'save' },
            SLOT: { type: 'number', defaultValue: 1 },
            SPD: { type: 'number', defaultValue: 160 }
          }
        },
        {
          opcode: 'duckGetState',
          blockType: 'reporter',
          text: '讀取小鴨狀態 [METRIC] (關節[JOINT])',
          arguments: {
            METRIC: { type: 'string', menu: 'D_METRIC', defaultValue: 'j_deg' },
            JOINT: { type: 'string', menu: 'D_JOINT', defaultValue: '0' }
          }
        }
      ],
      menus: {
        D_UART: {
          acceptReporters: true,
          items: [
            { text: 'uart0 (GPIO44/43)', value: 'uart0' },
            { text: 'uart1', value: 'uart1' }
          ]
        },
        D_LAY: {
          acceptReporters: true,
          items: [
            { text: '8軸雙足 (左腿1~4 / 右腿5~8)', value: 'leg8' },
            { text: '6軸雙足+2軸頭 (左1~3 / 右4~6 / 頭7~8)', value: 'leg6_head2' }
          ]
        },
        D_DIR: {
          acceptReporters: true,
          items: [
            { text: '正向 (+1)', value: '1' },
            { text: '反向 (-1)', value: '-1' }
          ]
        },
        D_ID: {
          acceptReporters: true,
          items: [
            ...Array.from({ length: 15 }, (_, i) => ({ text: `ID ${i + 1}`, value: String(i + 1) })),
            { text: '不使用 (0)', value: '0' }
          ]
        },
        D_JOINT: {
          acceptReporters: true,
          items: [
            { text: 'J1 (左髖側擺)', value: '0' },
            { text: 'J2 (左髖前後)', value: '1' },
            { text: 'J3 (左膝蓋)', value: '2' },
            { text: 'J4 (左踝 / 右髖側擺)', value: '3' },
            { text: 'J5 (右髖側擺 / 右髖前後)', value: '4' },
            { text: 'J6 (右髖前後 / 右膝蓋)', value: '5' },
            { text: 'J7 (右膝蓋 / 頭部點頭)', value: '6' },
            { text: 'J8 (右踝 / 頭部搖頭)', value: '7' }
          ]
        },
        D_POSE: {
          acceptReporters: true,
          items: [
            { text: '標準微蹲站立 (Stand)', value: 'stand' },
            { text: '低重心蹲姿 (Crouch)', value: 'crouch' },
            { text: '全部關節歸零 (0°)', value: 'zero' },
            { text: '將目前實體姿勢設為原點 (0°)', value: 'set_zero' },
            { text: '釋放全部扭力 (手動示教/組裝)', value: 'release' },
            { text: '緊急停止全部馬達', value: 'stop' }
          ]
        },
        D_WALK: {
          acceptReporters: true,
          items: [
            { text: '前進走步', value: 'fwd' },
            { text: '後退走步', value: 'bwd' },
            { text: '左轉踏步', value: 'left' },
            { text: '右轉踏步', value: 'right' },
            { text: '左右搖擺 (鴨步賣萌)', value: 'waddle' },
            { text: '點頭打招呼 / 鞠躬', value: 'nod' },
            { text: '單腳站立 (抬左腳)', value: 'lift_l' },
            { text: '單腳站立 (抬右腳)', value: 'lift_r' }
          ]
        },
        D_MODE: {
          acceptReporters: true,
          items: [
            { text: '移至絕對角度', value: 'abs' },
            { text: '相對增減角度', value: 'rel' }
          ]
        },
        D_KF: {
          acceptReporters: true,
          items: [
            { text: '記錄目前 8 軸姿勢至影格', value: 'save' },
            { text: '移動至指定影格', value: 'goto' },
            { text: '依序播放全部已錄影格', value: 'play_all' },
            { text: '清除全部影格', value: 'clear' }
          ]
        },
        D_METRIC: {
          acceptReporters: true,
          items: [
            { text: '關節目前角度 (°)', value: 'j_deg' },
            { text: 'IMU 俯仰角 Pitch (°)', value: 'imu_pitch' },
            { text: 'IMU 側傾角 Roll (°)', value: 'imu_roll' },
            { text: 'IMU 航向角 Yaw (°)', value: 'imu_yaw' },
            { text: '已錄影格數', value: 'kf_cnt' }
          ]
        }
      }
    };
  }

  _num(v, def) { return (v !== undefined && v !== null && v !== '') ? Number(v) : def; }

  duckInit(args) {
    return this._execRepl(
      `_kb_duck.d_init(${this._pyQuote((args && args.UART) || 'uart0')}, ${this._pyQuote((args && args.LAYOUT) || 'leg8')}, ${this._num(args && args.L_DIR, 1)}, ${this._num(args && args.R_DIR, -1)})`,
      false, 5000
    );
  }
  duckSetJoint(args) {
    return this._execRepl(
      `_kb_duck.set_joint(${this._num(args && args.JOINT, 0)}, ${this._num(args && args.ID, 1)}, ${this._num(args && args.DIR, 1)}, ${this._num(args && args.MIN, -30)}, ${this._num(args && args.MAX, 30)})`
    );
  }
  duckPoseAction(args) {
    return this._execRepl(`_kb_duck.pose_act(${this._pyQuote((args && args.ACTION) || 'stand')})`, false, 6000);
  }
  duckGaitParams(args) {
    return this._execRepl(
      `_kb_duck.set_gait(${this._num(args && args.STRIDE, 22)}, ${this._num(args && args.LIFT, 28)}, ${this._num(args && args.SWAY, 14)}, ${this._num(args && args.PERIOD, 0.7)})`
    );
  }
  duckWalk(args) {
    const steps = this._num(args && args.STEPS, 2);
    return this._execRepl(
      `_kb_duck.walk(${this._pyQuote((args && args.ACTION) || 'fwd')}, ${steps}, ${this._num(args && args.SPD, 180)})`,
      false, Math.max(6000, steps * 3500 + 3000)
    );
  }
  duckBalanceStep(args) {
    return this._execRepl(`_kb_duck.bal_step(${this._num(args && args.KPP, 0.8)}, ${this._num(args && args.KPR, 0.8)})`);
  }
  duckMoveJoint(args) {
    return this._execRepl(
      `_kb_duck.move_joint(${this._num(args && args.JOINT, 0)}, ${this._pyQuote((args && args.MODE) || 'abs')}, ${this._num(args && args.DEG, 15)}, ${this._num(args && args.SPD, 160)})`,
      false, 5000
    );
  }
  duckMoveAll(args) {
    return this._execRepl(
      `_kb_duck.move_all([${this._num(args && args.A1, 0)}, ${this._num(args && args.A2, 15)}, ${this._num(args && args.A3, 30)}, ${this._num(args && args.A4, -15)}, ${this._num(args && args.A5, 0)}, ${this._num(args && args.A6, 15)}, ${this._num(args && args.A7, 30)}, ${this._num(args && args.A8, -15)}], ${this._num(args && args.SPD, 160)})`,
      false, 8000
    );
  }
  duckKeyframe(args) {
    return this._execRepl(
      `_kb_duck.kf_act(${this._pyQuote((args && args.ACTION) || 'save')}, ${this._num(args && args.SLOT, 1)}, ${this._num(args && args.SPD, 160)})`,
      false, 12000
    );
  }
  duckGetState(args) {
    return this._execRepl(`_kb_duck.get_state(${this._pyQuote((args && args.METRIC) || 'j_deg')}, ${this._num(args && args.JOINT, 0)})`, true);
  }
}

module.exports = FutureLiteMicroDuckExtension;
