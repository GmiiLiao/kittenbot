/* 未來板 (FutureBoard ESP32) + 方糖盒 P0/P1 (GPIO32/33) 直連 KOI2 AI 鏡頭擴展插件 v1.1.0
 * 預設使用 P0 (GPIO 32) 與 P1 (GPIO 33) 連接 KOI2，完整保留未來板與方糖盒原本的 I2C 功能 (GPIO 15/21)！
 * （註：P3/P9/P14/P15/P16 屬 GD32 I2C 擴充腳位，硬體不支援 ESP32 UART）
 * 支援：
 *   1. 預設 P0/P1（並內建雙向腳位 TX/RX 自動偵測），同時可下拉切換 P2/P12、P0/P8、P13/P12 或方糖盒 I2C 埠
 *   2. 線上即時互動模式 (透過未來板 REPL 即時執行)
 *   3. 離線 MicroPython 按需精簡轉碼與下載至未來板獨立執行 (無需額外 koi2.py)
 */
const EXT_ID = 'futureKoi2I2C';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#CA6F1E"/><rect x="20" y="28" width="88" height="68" rx="14" fill="#2C3E50" stroke="#F8C471" stroke-width="5"/><circle cx="64" cy="62" r="22" fill="#1B2631" stroke="#F39C12" stroke-width="5"/><circle cx="64" cy="62" r="10" fill="#5DADE2"/><circle cx="68" cy="57" r="3" fill="#FFFFFF"/><text x="64" y="114" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="bold" fill="#FFF">KOI2 P0P1</text></svg>';
const menuIconURI = 'data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg);

const MPY_HEADER = [
  "class _KBKoi2I2C:",
  " _v=14",
  " def __init__(s):",
  "  s.u=None;s.tx=32;s.rx=33;s.dir=None;s.mir=None;s.box=[-1,-1,-1,-1];s.line=[-1,-1,-1,-1];s.num=-1;s.txt='';s.fa=[-1]*13;s.ba=s.bb=s.bab=0;s.ci=-1;s.cc=-1.0;s.conf=-1;s.ver='';s.ut=0;s.buf=''"
];
const MPY_FOOTER = ["_kb_koi2=_KBKoi2I2C()"];
const MPY_METHODS = {
  init: { deps: [], code: [
    " def init(s,tx=32,rx=33,uid=1):",
    "  from machine import UART",
    "  import time",
    "  tx=int(tx);rx=int(rx);uid=int(uid)",
    "  def _op(a,b):",
    "   if s.u is not None:",
    "    try:s.u.deinit()",
    "    except Exception:pass",
    "   s.u=UART(uid,115200,tx=a,rx=b);time.sleep_ms(100)",
    "   if s.u.any():s.u.read()",
    "  def _pv(raw):",
    "   if not raw:return",
    "   try:t=raw.decode()",
    "   except Exception:t=''.join(chr(b) for b in raw if 9<=b<127)",
    "   for ln in t.split('\\n'):",
    "    ln=ln.strip()",
    "    if ln.startswith('K0 '):s.ver=ln[3:].strip()",
    "  _op(tx,rx);s.tx=tx;s.rx=rx",
    "  s.u.write(b'\\r\\nK0\\r\\n');time.sleep_ms(160)",
    "  r=s.u.read();_pv(r)",
    "  if not r and rx not in (34,35,36,39):",
    "   _op(rx,tx);s.u.write(b'\\r\\nK0\\r\\n');time.sleep_ms(160);r2=s.u.read();_pv(r2)",
    "   if r2:s.tx=rx;s.rx=tx",
    "   else:_op(tx,rx)",
    "  if s.u.any():s.u.read()",
    "  s.ut=time.ticks_ms()"
  ]},
  _w: { deps: ['init'], code: [
    " def _w(s,cmd):",
    "  if s.u is None:s.init()",
    "  s.u.write(('\\r\\n'+str(cmd)+'\\r\\n').encode('utf-8'))"
  ]},
  _rst: { deps: [], code: [
    " def _rst(s):",
    "  s.box=[-1,-1,-1,-1];s.line=[-1,-1,-1,-1];s.num=-1;s.txt='';s.fa=[-1]*13;s.ci=-1;s.cc=-1.0;s.conf=-1"
  ]},
  update: { deps: ['init', '_rst'], code: [
    " def update(s,wait_ms=0):",
    "  import time",
    "  if s.u is None:s.init()",
    "  def _i(v,d=-1):",
    "   try:return int(float(v))",
    "   except Exception:return d",
    "  try:",
    "   if wait_ms>0 and not s.u.any():",
    "    t0=time.ticks_ms()",
    "    while not s.u.any() and time.ticks_diff(time.ticks_ms(),t0)<wait_ms:time.sleep_ms(15)",
    "   if s.u.any():",
    "    raw=s.u.read()",
    "    if raw:",
    "     try:s.buf+=raw.decode()",
    "     except Exception:s.buf+=''.join(chr(b) for b in raw if 9<=b<127)",
    "     if len(s.buf)>1024:s.buf=s.buf[-512:]",
    "     if '\\n' in s.buf:",
    "      lines=s.buf.split('\\n');s.buf=lines[-1]",
    "      for ln in lines[:-1]:",
    "       ln=ln.strip()",
    "       if not ln or ln[0]!='K':continue",
    "       c=[x for x in ln.split(' ') if x];k=c[0]",
    "       if k=='K0' and len(c)>=2:s.ver=' '.join(c[1:])",
    "       elif k in ('K31','K83') and len(c)>=6:s.box=[_i(x) for x in c[1:5]];s.num=_i(c[5]);s.ut=time.ticks_ms()",
    "       elif k=='K86' and len(c)>=7:s.box=[_i(x) for x in c[1:5]];s.num=_i(c[5]);s.conf=_i(c[6]);s.ut=time.ticks_ms()",
    "       elif k in ('K81','K82','K84','K20','K85') and len(c)>=6:s.box=[_i(x) for x in c[1:5]];s.txt=c[5];s.ut=time.ticks_ms()",
    "       elif k=='K42' and len(c)>=3:s.txt=c[1];s.num=float(c[2]);s.ut=time.ticks_ms()",
    "       elif k=='K15' and len(c)>=5:s.box=[_i(x) for x in c[1:5]];s.ut=time.ticks_ms()",
    "       elif k=='K19' and len(c)>=5:s.line=[_i(x) for x in c[1:5]];s.ut=time.ticks_ms()",
    "       elif k=='K65' and len(c)>=2:s.txt='-'.join(c[1:]);s.ut=time.ticks_ms()",
    "       elif k=='K34' and len(c)>=5:",
    "        vals=[_i(x) for x in c[1:14]]",
    "        while len(vals)<13:vals.append(-1)",
    "        s.fa=vals;s.box=vals[:4];s.ut=time.ticks_ms()",
    "       elif k=='K3' and len(c)>=2:",
    "        b=_i(c[1],0)",
    "        if b==1:s.ba=1",
    "        elif b==2:s.bb=1",
    "        elif b==3:s.bab=1",
    "       elif k=='K50' and len(c)>=3:s.ci=_i(c[1]);s.cc=float(c[2]);s.ut=time.ticks_ms()",
    "   if s.ut and time.ticks_diff(time.ticks_ms(),s.ut)>1500:s._rst()",
    "  except Exception:pass"
  ]},
  set_model: { deps: ['_w'], code: [
    " def set_model(s,m):",
    "  import time;m=int(m)",
    "  if m==9:s.num=0",
    "  elif m==4:s.num=-1",
    "  elif m==5:s.num=5",
    "  time.sleep_ms(120);s._w('');time.sleep_ms(120);s._w('K97 %d'%m);time.sleep_ms(400)",
    "  if s.dir is not None:s._w('K6 %d'%s.dir);time.sleep_ms(100)",
    "  if s.mir is not None:s._w('K7 %d'%s.mir);time.sleep_ms(100)"
  ]},
  cam_cfg: { deps: ['_w'], code: [
    " def cam_cfg(s,act):",
    "  import time;a=str(act)",
    "  if a=='dir_0':s.dir=0;s._w('K6 0')",
    "  elif a=='dir_1':s.dir=1;s._w('K6 1')",
    "  elif a=='dir_2':s.dir=2;s._w('K6 2')",
    "  elif a=='dir_3':s.dir=3;s._w('K6 3')",
    "  elif a=='mir_1':s.mir=1;s._w('K7 1')",
    "  elif a=='mir_0':s.mir=0;s._w('K7 0')",
    "  time.sleep_ms(120)"
  ]},
  show_text: { deps: ['_w'], code: [
    " def show_text(s,txt,x=10,y=10,ms=2000,col='#00ff00'):",
    "  import time",
    "  r,g,b=0,255,0",
    "  try:",
    "   if isinstance(col,(list,tuple)) and len(col)>=3:r,g,b=int(col[0]),int(col[1]),int(col[2])",
    "   elif isinstance(col,int):r,g,b=(col>>16)&255,(col>>8)&255,col&255",
    "   else:",
    "    h=str(col).strip().lstrip('#')",
    "    if len(h)>=6:r,g,b=int(h[0:2],16),int(h[2:4],16),int(h[4:6],16)",
    "  except Exception:pass",
    "  d=int(float(ms)*1000) if float(ms)<=30 else int(float(ms))",
    "  t=str(txt).strip().replace(' ','_')",
    "  s._w('K4 %d %d %d %d,%d,%d %s'%(int(x)+40,int(y),d,r,g,b,t));time.sleep_ms(80)"
  ]},
  media_act: { deps: ['_w'], code: [
    " def media_act(s,act,name,val=3):",
    "  import time;a=str(act);n=str(name).strip()",
    "  def _p(base):",
    "   return n if n.startswith('/') else base+n",
    "  v=float(val)",
    "  ms=int(v*1000) if v<=60 else int(v)",
    "  sec=max(1,int(v/1000) if v>60 else int(v))",
    "  if a in ('take_pic','take_pic_flash'):s._w('K2 %s'%_p('/flash/'));time.sleep_ms(300)",
    "  elif a=='take_pic_sd':s._w('K2 %s'%_p('/sd/'));time.sleep_ms(300)",
    "  elif a in ('show_pic','show_pic_flash'):s._w('K1 %s %d'%(_p('/flash/'),ms));time.sleep_ms(120)",
    "  elif a=='show_pic_sd':s._w('K1 %s %d'%(_p('/sd/'),ms));time.sleep_ms(120)",
    "  elif a=='rec_audio':s._w('K61 %s %d'%(_p('/sd/'),sec));time.sleep_ms(120)",
    "  elif a=='play_audio':s._w('K62 %s'%_p('/sd/'));time.sleep_ms(120)"
  ]},
  btn: { deps: ['update'], code: [
    " def btn(s,b):",
    "  s.update();b=str(b)",
    "  if b=='A' and s.ba:s.ba=0;return True",
    "  if b=='B' and s.bb:s.bb=0;return True",
    "  if b=='AB' and s.bab:s.bab=0;return True",
    "  return False"
  ]},
  get_ver: { deps: ['_w'], code: [
    " def get_ver(s):",
    "  import time",
    "  if s.ver:return s.ver",
    "  if s.u is None:s.init()",
    "  if s.ver:return s.ver",
    "  for _ in range(4):",
    "   if s.u.any():s.u.read()",
    "   s._w('K0');time.sleep_ms(260)",
    "   raw=s.u.read()",
    "   if raw:",
    "    try:t=raw.decode()",
    "    except Exception:t=''.join(chr(b) for b in raw if 9<=b<127)",
    "    for ln in t.split('\\n'):",
    "     ln=ln.strip()",
    "     if ln.startswith('K0 '):s.ver=ln[3:].strip();return s.ver",
    "  return s.ver"
  ]},
  get_box: { deps: ['update'], code: [
    " def get_box(s,idx):",
    "  s.update(120)",
    "  return s.box[int(idx)] if 0<=int(idx)<4 else -1"
  ]},
  get_line: { deps: ['update'], code: [
    " def get_line(s,idx):",
    "  s.update(120)",
    "  return s.line[int(idx)] if 0<=int(idx)<4 else -1"
  ]},
  get_res: { deps: ['update'], code: [
    " def get_res(s,fld):",
    "  s.update(120);f=str(fld)",
    "  if f=='str':return s.txt",
    "  if f=='num':return s.num",
    "  if f=='conf':",
    "   if s.conf>=0:return s.conf",
    "   x=5 if s.num==-1 else min(float(s.num),5.0)",
    "   return round((5.0-x)/5.0*100.0,1)",
    "  if f=='cls_idx':return s.ci",
    "  if f=='cls_conf':return int(s.cc*100) if s.cc>=0 else -1",
    "  return ''"
  ]},
  get_face: { deps: ['update'], code: [
    " def get_face(s,idx):",
    "  s.update(120);i=int(idx)",
    "  if i==13:return int(s.fa[8])-int(s.fa[9]) if s.fa[8]>=0 and s.fa[9]>=0 else -1",
    "  return s.fa[i] if 0<=i<len(s.fa) else -1"
  ]},
  color_act: { deps: ['_w'], code: [
    " def color_act(s,act):",
    "  a=str(act)",
    "  if a=='cal':s._w('K16')",
    "  elif a=='sw0':s._w('K18 0')",
    "  elif a=='sw1':s._w('K18 1')",
    "  elif a=='sw2':s._w('K18 2')",
    "  elif a=='sw3':s._w('K18 3')",
    "  elif a=='sw9':s._w('K18 9')"
  ]},
  scan_type: { deps: ['_w'], code: [
    " def scan_type(s,tp):s._w('K21 %d'%int(tp))"
  ]},
  asr_add: { deps: ['_w'], code: [
    " def asr_add(s,key):s._w('K64 %s'%str(key))"
  ]},
  cls_cmd: { deps: ['_w'], code: [
    " def cls_cmd(s,act,tag=''):",
    "  a=str(act);t=str(tag)",
    "  if a=='add':s._w('K41 %s'%t)",
    "  elif a=='get':s._w('K42')",
    "  elif a=='target':s._w('K42 %s'%t)",
    "  elif a=='save':s._w('K43 %s'%t)",
    "  elif a=='load':s._w('K44 %s'%t)",
    "  elif a=='reset':s._w('K45')"
  ]},
  send_raw: { deps: ['_w'], code: [
    " def send_raw(s,cmd):s._w(str(cmd))"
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

class FutureKoi2I2CExtension {
  constructor(runtime) {
    this.runtime = runtime;
    this.EXTENSION_ID = EXT_ID;
    this._hookedGens = new WeakSet();
    this._usedByDefs = new WeakMap();
    this.helpersReady = false;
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
            b.svgPath_.setAttribute('fill', b.colour_ || '#E67E22');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#AF601A');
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
      if (tb.type === 'colour_picker' && typeof tb.getFieldValue === 'function') return this._pyQuote(tb.getFieldValue('COLOUR'));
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
    gen.definitions_['kb_koi2_i2c_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = [
      'KOI_PORT', 'KOI_MODEL', 'KOI_CAM', 'KOI_MEDIA', 'KOI_BTN', 'KOI_BOX',
      'KOI_LINE', 'KOI_RES', 'KOI_FACE', 'KOI_COLOR', 'KOI_SCAN', 'KOI_CLS'
    ];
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

    regCmd('koiInit', ['init'], (g, b) => {
      const raw = this._getStrArg(g, b, 'PORT', '32,33').replace(/^["']|["']$/g, '');
      const parts = raw.split(',');
      const tx = Number(parts[0]) || 32;
      const rx = Number(parts[1]) || 33;
      return `_kb_koi2.init(${tx}, ${rx}, 1)`;
    });
    regCmd('koiUpdate', ['update'], () => `_kb_koi2.update()`);
    regCmd('koiSetModel', ['set_model'], (g, b) => `_kb_koi2.set_model(${this._getNumArg(g, b, 'MODEL', 9)})`);
    regCmd('koiCamera', ['cam_cfg'], (g, b) => `_kb_koi2.cam_cfg(${this._getStrArg(g, b, 'ACTION', 'dir_0')})`);
    regCmd('koiDisplayText', ['show_text'], (g, b) => `_kb_koi2.show_text(${this._getStrArg(g, b, 'TEXT', 'Hello')}, ${this._getNumArg(g, b, 'X', 10)}, ${this._getNumArg(g, b, 'Y', 10)}, ${this._getNumArg(g, b, 'MS', 2000)}, ${this._getStrArg(g, b, 'COLOR', '#00ff00')})`);
    regCmd('koiMediaAction', ['media_act'], (g, b) => `_kb_koi2.media_act(${this._getStrArg(g, b, 'ACTION', 'take_pic')}, ${this._getStrArg(g, b, 'NAME', 'pic.jpg')}, ${this._getNumArg(g, b, 'VAL', 2000)})`);
    regRep('koiBtnPressed', ['btn'], (g, b) => `_kb_koi2.btn(${this._getStrArg(g, b, 'BTN', 'A')})`);
    regRep('koiVersion', ['get_ver'], () => `_kb_koi2.get_ver()`);

    regRep('koiGetBox', ['get_box'], (g, b) => `_kb_koi2.get_box(${this._getNumArg(g, b, 'FIELD', 0)})`);
    regRep('koiGetLine', ['get_line'], (g, b) => `_kb_koi2.get_line(${this._getNumArg(g, b, 'FIELD', 0)})`);
    regRep('koiGetResult', ['get_res'], (g, b) => `_kb_koi2.get_res(${this._getStrArg(g, b, 'FIELD', 'str')})`);
    regRep('koiGetFaceAttr', ['get_face'], (g, b) => `_kb_koi2.get_face(${this._getNumArg(g, b, 'ATTR', 8)})`);

    regCmd('koiColorAction', ['color_act'], (g, b) => `_kb_koi2.color_act(${this._getStrArg(g, b, 'ACTION', 'cal')})`);
    regCmd('koiScanType', ['scan_type'], (g, b) => `_kb_koi2.scan_type(${this._getNumArg(g, b, 'TYPE', 0)})`);
    regCmd('koiAsrAdd', ['asr_add'], (g, b) => `_kb_koi2.asr_add(${this._getStrArg(g, b, 'KEY', 'hello')})`);
    regCmd('koiClassifierCmd', ['cls_cmd'], (g, b) => `_kb_koi2.cls_cmd(${this._getStrArg(g, b, 'ACTION', 'add')}, ${this._getStrArg(g, b, 'TAG', 'tag1')})`);
    regCmd('koiSendRaw', ['send_raw'], (g, b) => `_kb_koi2.send_raw(${this._getStrArg(g, b, 'CMD', 'K0')})`);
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

  async _execRepl(pyLine, isReporter = false, timeout = 3000) {
    const board = this._getConnectedBoard();
    if (!board) return isReporter ? '' : undefined;
    try {
      if (board.repl) {
        const check = await board.repl.execLine("print('$tmp=', getattr(globals().get('_kb_koi2'), '_v', 0)==14)\r\n", 2000);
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
            return out.split('$tmp=')[1].split(/[\r\n]/)[0].trim();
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
      console.warn('[futureKoi2I2C REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: 'KOI2 (P0/P1)',
      masterExt: 'futureboard@kext',
      color1: '#E67E22',
      color2: '#CA6F1E',
      color3: '#AF601A',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. 初始化與鏡頭基本控制 (預設 P0/P1，保留 I2C 功能)' },
        {
          opcode: 'koiInit',
          blockType: 'command',
          text: '初始化 KOI2 腳位 [PORT]',
          arguments: {
            PORT: { type: 'string', menu: 'KOI_PORT', defaultValue: '32,33' }
          }
        },
        {
          opcode: 'koiUpdate',
          blockType: 'command',
          text: '讀取並更新 KOI2 辨識資料 (放入重複迴圈)'
        },
        {
          opcode: 'koiSetModel',
          blockType: 'command',
          text: 'KOI2 切換 AI 模式 [MODEL]',
          arguments: {
            MODEL: { type: 'string', menu: 'KOI_MODEL', defaultValue: '9' }
          }
        },
        {
          opcode: 'koiCamera',
          blockType: 'command',
          text: 'KOI2 鏡頭設定 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'KOI_CAM', defaultValue: 'dir_0' }
          }
        },
        {
          opcode: 'koiDisplayText',
          blockType: 'command',
          text: 'KOI2 螢幕顯示文字 [TEXT] X[X] Y[Y] 停留[MS]ms 顏色[COLOR]',
          arguments: {
            TEXT: { type: 'string', defaultValue: 'Hello' },
            X: { type: 'number', defaultValue: 10 },
            Y: { type: 'number', defaultValue: 10 },
            MS: { type: 'number', defaultValue: 2000 },
            COLOR: { type: 'color', defaultValue: '#00ff00' }
          }
        },
        {
          opcode: 'koiMediaAction',
          blockType: 'command',
          text: 'KOI2 [ACTION] 檔名 [NAME] 時間(秒) [VAL]',
          arguments: {
            ACTION: { type: 'string', menu: 'KOI_MEDIA', defaultValue: 'take_pic_flash' },
            NAME: { type: 'string', defaultValue: 'pic.jpg' },
            VAL: { type: 'number', defaultValue: 3 }
          }
        },
        {
          opcode: 'koiBtnPressed',
          blockType: 'Boolean',
          text: 'KOI2 按鍵 [BTN] 被按下?',
          arguments: {
            BTN: { type: 'string', menu: 'KOI_BTN', defaultValue: 'A' }
          }
        },
        {
          opcode: 'koiVersion',
          blockType: 'reporter',
          text: 'KOI2 韌體版本',
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. 辨識結果讀取' },
        {
          opcode: 'koiGetBox',
          blockType: 'reporter',
          text: 'KOI2 目標方框 [FIELD]',
          arguments: {
            FIELD: { type: 'string', menu: 'KOI_BOX', defaultValue: '0' }
          }
        },
        {
          opcode: 'koiGetLine',
          blockType: 'reporter',
          text: 'KOI2 巡線座標 [FIELD]',
          arguments: {
            FIELD: { type: 'string', menu: 'KOI_LINE', defaultValue: '0' }
          }
        },
        {
          opcode: 'koiGetResult',
          blockType: 'reporter',
          text: 'KOI2 辨識結果 [FIELD]',
          arguments: {
            FIELD: { type: 'string', menu: 'KOI_RES', defaultValue: 'str' }
          }
        },
        {
          opcode: 'koiGetFaceAttr',
          blockType: 'reporter',
          text: 'KOI2 人臉屬性 [ATTR]',
          arguments: {
            ATTR: { type: 'string', menu: 'KOI_FACE', defaultValue: '8' }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. 顏色 / 巡線 / 條碼 / 語音 / 特徵分類' },
        {
          opcode: 'koiColorAction',
          blockType: 'command',
          text: 'KOI2 顏色/巡線 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'KOI_COLOR', defaultValue: 'cal' }
          }
        },
        {
          opcode: 'koiScanType',
          blockType: 'command',
          text: 'KOI2 條碼掃描切換 [TYPE]',
          arguments: {
            TYPE: { type: 'string', menu: 'KOI_SCAN', defaultValue: '0' }
          }
        },
        {
          opcode: 'koiAsrAdd',
          blockType: 'command',
          text: 'KOI2 語音辨識新增關鍵字 [KEY]',
          arguments: {
            KEY: { type: 'string', defaultValue: 'hello' }
          }
        },
        {
          opcode: 'koiClassifierCmd',
          blockType: 'command',
          text: 'KOI2 特徵分類 [ACTION] 標籤/檔名 [TAG]',
          arguments: {
            ACTION: { type: 'string', menu: 'KOI_CLS', defaultValue: 'add' },
            TAG: { type: 'string', defaultValue: 'tag1' }
          }
        },
        {
          opcode: 'koiSendRaw',
          blockType: 'command',
          text: 'KOI2 發送原始指令 [CMD]',
          arguments: {
            CMD: { type: 'string', defaultValue: 'K0' }
          }
        }
      ],
      menus: {
        KOI_PORT: {
          acceptReporters: true,
          items: [
            { text: 'P0/P1 (預設, GPIO32/33)', value: '32,33' },
            { text: 'P1/P0 (GPIO33/32)', value: '33,32' },
            { text: 'P2/P12 (原生UART, GPIO25/39)', value: '25,39' },
            { text: 'P0/P8 (GPIO32/12)', value: '32,12' },
            { text: 'P13/P12 (GPIO26/39)', value: '26,39' },
            { text: '方糖盒I2C埠 (GPIO15/21)', value: '15,21' }
          ]
        },
        KOI_MODEL: {
          acceptReporters: true,
          items: [
            { text: '人臉屬性 (FaceAttr)', value: '9' },
            { text: '色塊追蹤 (ColorBlob)', value: '16' },
            { text: '巡線偵測 (LineFollower)', value: '32' },
            { text: '特徵分類 (ClassifyImage)', value: '5' },
            { text: '條碼/QR掃描 (CodeScan)', value: '256' },
            { text: '口罩偵測 (MaskDetection)', value: '7' },
            { text: '交通標誌 (TrafficSign)', value: '1' },
            { text: '數字辨識 (Number)', value: '4' },
            { text: '字母辨識 (Letter)', value: '6' },
            { text: '物件追蹤 (ObjectTracking)', value: '2' },
            { text: '自訂模型 (CustomModel)', value: '3' },
            { text: 'KModel影像分類', value: '49' },
            { text: '無/關閉模型 (None)', value: '0' }
          ]
        },
        KOI_CAM: {
          acceptReporters: true,
          items: [
            { text: '前置鏡頭 (0°)', value: 'dir_0' },
            { text: '後置鏡頭 (180°)', value: 'dir_2' },
            { text: '旋轉 90° (僅預覽/不支援AI)', value: 'dir_1' },
            { text: '旋轉 270° (僅預覽/不支援AI)', value: 'dir_3' },
            { text: '開啟畫面鏡像', value: 'mir_1' },
            { text: '關閉畫面鏡像', value: 'mir_0' }
          ]
        },
        KOI_MEDIA: {
          acceptReporters: true,
          items: [
            { text: '拍照存檔 (內建Flash)', value: 'take_pic_flash' },
            { text: '顯示圖片 (內建Flash)', value: 'show_pic_flash' },
            { text: '拍照存檔 (SD卡)', value: 'take_pic_sd' },
            { text: '顯示圖片 (SD卡)', value: 'show_pic_sd' },
            { text: '錄音 (SD卡, 秒)', value: 'rec_audio' },
            { text: '播放音訊 (SD卡)', value: 'play_audio' }
          ]
        },
        KOI_BTN: {
          acceptReporters: true,
          items: [
            { text: 'A 鍵', value: 'A' },
            { text: 'B 鍵', value: 'B' },
            { text: 'A+B 鍵', value: 'AB' }
          ]
        },
        KOI_BOX: {
          acceptReporters: true,
          items: [
            { text: 'X 座標', value: '0' },
            { text: 'Y 座標', value: '1' },
            { text: '寬度 W', value: '2' },
            { text: '高度 H', value: '3' }
          ]
        },
        KOI_LINE: {
          acceptReporters: true,
          items: [
            { text: '起點 X1', value: '0' },
            { text: '起點 Y1', value: '1' },
            { text: '終點 X2', value: '2' },
            { text: '終點 Y2', value: '3' }
          ]
        },
        KOI_RES: {
          acceptReporters: true,
          items: [
            { text: '文字 / 條碼 / 標籤', value: 'str' },
            { text: '數值 / 數量 / ID', value: 'num' },
            { text: '信心度 / 相似度 (%)', value: 'conf' },
            { text: 'KModel 分類索引', value: 'cls_idx' },
            { text: 'KModel 分類信心度 (%)', value: 'cls_conf' }
          ]
        },
        KOI_FACE: {
          acceptReporters: true,
          items: [
            { text: '人臉總數', value: '8' },
            { text: '男性人數', value: '9' },
            { text: '女性人數', value: '13' },
            { text: '張嘴人數', value: '10' },
            { text: '微笑人數', value: '11' },
            { text: '戴眼鏡人數', value: '12' },
            { text: '人臉框 X', value: '0' },
            { text: '人臉框 Y', value: '1' },
            { text: '人臉框寬 W', value: '2' },
            { text: '人臉框高 H', value: '3' }
          ]
        },
        KOI_COLOR: {
          acceptReporters: true,
          items: [
            { text: '校準色塊 / 巡線顏色', value: 'cal' },
            { text: '紅色 (ID 0)', value: 'sw0' },
            { text: '藍色 (ID 1)', value: 'sw1' },
            { text: '綠色 (ID 2)', value: 'sw2' },
            { text: '黃色/黑色 (ID 3)', value: 'sw3' },
            { text: '自訂色塊 (ID 9)', value: 'sw9' }
          ]
        },
        KOI_SCAN: {
          acceptReporters: true,
          items: [
            { text: 'QR Code', value: '0' },
            { text: '條碼 (Barcode)', value: '1' },
            { text: 'AprilTag', value: '2' }
          ]
        },
        KOI_CLS: {
          acceptReporters: true,
          items: [
            { text: '新增訓練標籤', value: 'add' },
            { text: '辨識最相似結果', value: 'get' },
            { text: '指定辨識目標標籤', value: 'target' },
            { text: '儲存模型到 SD', value: 'save' },
            { text: '從 SD 載入模型', value: 'load' },
            { text: '重置分類器', value: 'reset' }
          ]
        }
      }
    };
  }

  koiInit(args) {
    const raw = String((args && args.PORT) || '32,33');
    const parts = raw.split(',');
    const tx = Number(parts[0]) || 32;
    const rx = Number(parts[1]) || 33;
    return this._execRepl(`_kb_koi2.init(${tx}, ${rx}, 1)`, false, 2500);
  }
  koiUpdate() { return this._execRepl('_kb_koi2.update()', false, 1500); }
  koiSetModel(args) { return this._execRepl(`_kb_koi2.set_model(${Number((args && args.MODEL) ?? 9)})`, false, 2500); }
  koiCamera(args) { return this._execRepl(`_kb_koi2.cam_cfg(${this._pyQuote((args && args.ACTION) || 'dir_0')})`); }
  koiDisplayText(args) {
    return this._execRepl(
      `_kb_koi2.show_text(${this._pyQuote((args && args.TEXT) || 'Hello')}, ${Number((args && args.X) || 10)}, ${Number((args && args.Y) || 10)}, ${Number((args && args.MS) || 2000)}, ${this._pyQuote((args && args.COLOR) || '#00ff00')})`
    );
  }
  koiMediaAction(args) {
    return this._execRepl(
      `_kb_koi2.media_act(${this._pyQuote((args && args.ACTION) || 'take_pic_flash')}, ${this._pyQuote((args && args.NAME) || 'pic.jpg')}, ${Number((args && args.VAL) || 3)})`
    );
  }
  koiBtnPressed(args) { return this._execRepl(`_kb_koi2.btn(${this._pyQuote((args && args.BTN) || 'A')})`, true); }
  koiVersion() { return this._execRepl('_kb_koi2.get_ver()', true, 4500); }
  koiGetBox(args) { return this._execRepl(`_kb_koi2.get_box(${Number((args && args.FIELD) || 0)})`, true); }
  koiGetLine(args) { return this._execRepl(`_kb_koi2.get_line(${Number((args && args.FIELD) || 0)})`, true); }
  koiGetResult(args) { return this._execRepl(`_kb_koi2.get_res(${this._pyQuote((args && args.FIELD) || 'str')})`, true); }
  koiGetFaceAttr(args) { return this._execRepl(`_kb_koi2.get_face(${Number((args && args.ATTR) || 8)})`, true); }
  koiColorAction(args) { return this._execRepl(`_kb_koi2.color_act(${this._pyQuote((args && args.ACTION) || 'cal')})`); }
  koiScanType(args) { return this._execRepl(`_kb_koi2.scan_type(${Number((args && args.TYPE) || 0)})`); }
  koiAsrAdd(args) { return this._execRepl(`_kb_koi2.asr_add(${this._pyQuote((args && args.KEY) || 'hello')})`); }
  koiClassifierCmd(args) {
    return this._execRepl(`_kb_koi2.cls_cmd(${this._pyQuote((args && args.ACTION) || 'add')}, ${this._pyQuote((args && args.TAG) || 'tag1')})`);
  }
  koiSendRaw(args) { return this._execRepl(`_kb_koi2.send_raw(${this._pyQuote((args && args.CMD) || 'K0')})`); }
}

module.exports = FutureKoi2I2CExtension;
