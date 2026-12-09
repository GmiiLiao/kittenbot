/* 未來板 Lite AI (futureboard-lite-mpy, ESP32-S3) 板載 6軸IMU (SC7I22) + 雙輪差速 / 四輪麥輪全向車 + PCA9685 擴展插件 v2.0.0
 * 比對方糖盒方案全面升級：
 *   1. 支援雙輪差速車 (2WD) 與 四輪麥克納姆輪全向車 (4WD Mecanum，前進/後退/左右平移/斜移/任意角度＋航向鎖定)
 *   2. 編碼馬達 ID 擴充為 1~8 號
 *   3. 絕對航向角採最短路徑 [-180°, +180°)，新增明確「左轉 (逆時針) / 右轉 (順時針)」模式，修正 -90° 繞遠路 270° 問題
 *   4. 原本 20 顆積木精簡整合為 10 顆下拉式積木，支援線上即時互動 (REPL) 與離線 MicroPython 按需精簡轉碼
 */
const EXT_ID = 'futureLiteImuCar';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#0077B6"/><circle cx="64" cy="64" r="44" fill="#0A192F" stroke="#00E5FF" stroke-width="6"/><polygon points="64,22 50,78 64,68 78,78" fill="#FFD60A"/><circle cx="64" cy="64" r="6" fill="#FFFFFF"/></svg>';
const menuIconURI = 'data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg);

const MPY_HEADER = [
  "class _KBLiteImuCarHelper:",
  " _v=21",
  " def __init__(s):",
  "  s.imu=s.motor=s.pca=None;s.mec=False;s.ids=[1,2];s.dirs=[-1,1];s.p=[None,None];s.a=[0.0,0.0];s.a0=[0.0,0.0]",
  "  s.wd,s.wc,s.ax,s.tg,s.ys,s.md=6.6,20.7345,14.2,1.0,1.0,0",
  "  s.kp,s.ki,s.kd=8.0,0.05,1.2;s.ty=s.iy=s.le=s.ho=0.0"
];
const MPY_FOOTER = ["_kb_lite_car=_KBLiteImuCarHelper()"];
const MPY_METHODS = {
  _w: { deps: [], code: [
    " def _w(s,d):return((float(d)+180.0)%360.0)-180.0"
  ]},
  ensure_imu: { deps: [], code: [
    " def ensure_imu(s):",
    "  if s.imu is None:from sensor import IMU;s.imu=IMU()",
    "  return s.imu"
  ]},
  _upd: { deps: ['_w'], code: [
    " def _upd(s):",
    "  if s.motor is None:return",
    "  import time",
    "  try:",
    "   for i,mid in enumerate(s.ids):",
    "    pv=s.motor.get_position(mid);time.sleep_ms(6)",
    "    if pv is not None:",
    "     pv=float(pv)",
    "     if s.p[i] is None:s.p[i]=pv",
    "     d=pv-s.p[i]",
    "     if abs(d)>180.0:d=s._w(d)",
    "     s.p[i]=pv;s.a[i]+=d*s.dirs[i]",
    "  except Exception:pass"
  ]},
  _lr: { deps: [], code: [
    " def _lr(s):",
    "  if s.mec and len(s.a)>=4:return 0.5*(s.a[0]+s.a[2]),0.5*(s.a[1]+s.a[3])",
    "  return s.a[0],s.a[1]"
  ]},
  car_reset: { deps: ['ensure_imu', '_upd', '_lr'], code: [
    " def car_reset(s,act='both'):",
    "  a=str(act)",
    "  if a=='cal_all':",
    "   try:imu=s.ensure_imu();imu.calibrate();imu.reset_yaw()",
    "   except Exception:pass",
    "  elif a in ('heading','both'):",
    "   try:imu=s.ensure_imu();imu.reset_yaw()",
    "   except Exception:pass",
    "  s._upd()",
    "  if a in ('cal_all','heading','both'):",
    "   al,ar=s._lr();s.ho=al-ar;s.ty=s.iy=s.le=0.0",
    "  if a in ('cal_all','encoders','both'):",
    "   s.a0=[x for x in s.a]"
  ]},
  get_imu_yaw: { deps: ['ensure_imu'], code: [
    " def get_imu_yaw(s):",
    "  try:imu=s.ensure_imu();imu.update();return round(float(imu.yaw())*s.ys,2)",
    "  except Exception:return 0.0"
  ]},
  get_enc_yaw: { deps: ['_upd', '_lr'], code: [
    " def get_enc_yaw(s,refresh=False):",
    "  if refresh:s._upd()",
    "  al,ar=s._lr();dn=2.0*(s.ax/s.wd)*s.tg",
    "  return round(((al-ar)-s.ho)/dn,2) if dn>0 else 0.0"
  ]},
  get_yaw: { deps: ['get_imu_yaw', 'get_enc_yaw'], code: [
    " def get_yaw(s,refresh=False):",
    "  if s.md==1:return s.get_enc_yaw(refresh)",
    "  iy=s.get_imu_yaw()",
    "  if s.md==2 and s.motor is not None:",
    "   ey=s.get_enc_yaw(refresh);return round(0.75*iy+0.25*ey,2)",
    "  return iy"
  ]},
  _dxy: { deps: ['_upd'], code: [
    " def _dxy(s,refresh=False):",
    "  if refresh:s._upd()",
    "  ds=[s.a[i]-s.a0[i] for i in range(len(s.a))]",
    "  if s.mec and len(ds)>=4:",
    "   dy=(0.25*(ds[0]+ds[1]+ds[2]+ds[3])/360.0)*s.wc",
    "   dx=(0.25*(ds[0]-ds[1]-ds[2]+ds[3])/360.0)*s.wc",
    "   return dx,dy",
    "  return 0.0,(0.5*(ds[0]+ds[1])/360.0)*s.wc"
  ]},
  get_metric: { deps: ['get_yaw', 'get_imu_yaw', 'get_enc_yaw', '_dxy', 'ensure_imu', '_w'], code: [
    " def get_metric(s,m='yaw'):",
    "  import math;k=str(m)",
    "  if k=='yaw':return round(s._w(s.get_yaw(True)),2)",
    "  if k=='imu_yaw':return round(s._w(s.get_imu_yaw()),2)",
    "  if k=='enc_yaw':return round(s._w(s.get_enc_yaw(True)),2)",
    "  if k in ('dist_cm','strafe_cm'):",
    "   dx,dy=s._dxy(True)",
    "   if k=='strafe_cm':return round(dx,2)",
    "   return round(math.hypot(dx,dy),2) if s.mec else round(dy,2)",
    "  imu=s.ensure_imu();imu.update()",
    "  if k=='pitch':return round(float(imu.pitch()),2)",
    "  if k=='roll':return round(float(imu.roll()),2)",
    "  if k=='gx':return round(float(imu.read_gyroscope()[0]),2)",
    "  if k=='gy':return round(float(imu.read_gyroscope()[1]),2)",
    "  if k=='gz':return round(float(imu.read_gyroscope()[2]),2)",
    "  return 0.0"
  ]},
  _init_hw: { deps: ['_upd', 'car_reset'], code: [
    " def _init_hw(s,uart_port,ids,dirs,wheel_cm,axle_cm,turn_gain,yaw_sign,mode,mec):",
    "  from machine import Pin;from encoderMotor import EncoderMotor;import math,time",
    "  if uart_port=='uart0':Pin(43,Pin.IN,Pin.PULL_UP);Pin(44,Pin.OUT)",
    "  s.motor=EncoderMotor(uart_port);s.mec=bool(mec)",
    "  s.ids=[int(x) for x in ids];s.dirs=[1 if int(x)>=0 else -1 for x in dirs]",
    "  n=len(s.ids);s.p=[None]*n;s.a=[0.0]*n;s.a0=[0.0]*n",
    "  wd=float(wheel_cm);ax=float(axle_cm)",
    "  if wd>20.0:wd/=10.0",
    "  if ax>40.0:ax/=10.0",
    "  s.wd=max(1.0,wd);s.wc=math.pi*s.wd;s.ax=max(1.0,ax);s.tg=max(0.1,float(turn_gain));s.ys=float(yaw_sign);s.md=int(mode)",
    "  for mid in s.ids:",
    "   try:s.motor.set_mode(2,mid);time.sleep_ms(6)",
    "   except Exception:",
    "    try:s.motor.set_mode(2);time.sleep_ms(6)",
    "    except Exception:pass",
    "  s.car_reset('cal_all')"
  ]},
  init_car: { deps: ['_init_hw'], code: [
    " def init_car(s,uart_port='uart0',left_id=1,left_dir=-1,right_id=2,right_dir=1,wheel_cm=6.6,axle_cm=14.2,turn_gain=1.0,yaw_sign=1.0,mode=0):",
    "  s._init_hw(uart_port,[left_id,right_id],[left_dir,right_dir],wheel_cm,axle_cm,turn_gain,yaw_sign,mode,False)"
  ]},
  init_mec: { deps: ['_init_hw'], code: [
    " def init_mec(s,uart_port='uart0',fl=1,fl_dir=-1,fr=2,fr_dir=1,rl=3,rl_dir=-1,rr=4,rr_dir=1,wheel_cm=6.0,axle_cm=16.0,turn_gain=1.0,yaw_sign=1.0,mode=0):",
    "  s._init_hw(uart_port,[fl,fr,rl,rr],[fl_dir,fr_dir,rl_dir,rr_dir],wheel_cm,axle_cm,turn_gain,yaw_sign,mode,True)"
  ]},
  set_pid: { deps: [], code: [
    " def set_pid(s,kp,ki,kd,turn_gain=None):",
    "  s.kp,s.ki,s.kd=float(kp),float(ki),float(kd)",
    "  if turn_gain is not None:s.tg=max(0.1,float(turn_gain))",
    "  s.iy=s.le=0.0"
  ]},
  _set_wheels: { deps: [], code: [
    " def _set_wheels(s,spds):",
    "  if s.motor is None:return",
    "  import time",
    "  mx=max([abs(float(v)) for v in spds]+[1.0])",
    "  sc=480.0/mx if mx>480.0 else 1.0",
    "  for i,mid in enumerate(s.ids):",
    "   v=int(float(spds[i])*sc*s.dirs[i])",
    "   s.motor.set_speed(mid,v,0);time.sleep_ms(5)"
  ]},
  stop_car: { deps: [], code: [
    " def stop_car(s):",
    "  if s.motor is None:return",
    "  import time",
    "  for mid in s.ids:s.motor.set_speed(mid,0,0);time.sleep_ms(5)"
  ]},
  car_step: { deps: ['_upd', 'get_yaw', '_set_wheels', '_w'], code: [
    " def car_step(s,target_yaw=0.0,dir_deg=0.0,speed_dps=240):",
    "  import math",
    "  if s.md!=0:s._upd()",
    "  er=s._w(float(target_yaw)-s.get_yaw(False));s.iy=max(-150.0,min(150.0,s.iy+er));dr=er-s.le;s.le=er",
    "  c=s.kp*er+s.ki*s.iy+s.kd*dr;mc=max(60.0,abs(float(speed_dps))*0.65);c=max(-mc,min(mc,c))",
    "  r=math.radians(float(dir_deg));vy=float(speed_dps)*math.cos(r);vx=float(speed_dps)*math.sin(r)",
    "  if s.mec:s._set_wheels([vy+vx+c,vy-vx-c,vy-vx+c,vy+vx-c])",
    "  else:s._set_wheels([vy+c,vy-c])"
  ]},
  car_move: { deps: ['car_reset', '_upd', '_dxy', 'car_step', 'stop_car'], code: [
    " def car_move(s,target_yaw=0.0,dir_deg=0.0,val=20,unit='cm',speed_dps=240):",
    "  import math,time;v=float(val);sp=abs(float(speed_dps));dg=float(dir_deg);u=str(unit)",
    "  if v==0 or sp==0:return",
    "  if v<0:dg=(dg+180.0)%360.0;v=abs(v)",
    "  s.car_reset('encoders');s.iy=s.le=0.0",
    "  try:",
    "   if u in ('sec','ms'):",
    "    ms=int(v*1000.0) if u=='sec' else int(v);t0=time.ticks_ms()",
    "    while time.ticks_diff(time.ticks_ms(),t0)<ms:s.car_step(target_yaw,dg,sp);time.sleep_ms(12)",
    "   else:",
    "    dist_cm=v/10.0 if u=='mm' else v",
    "    s._upd()",
    "    if s.p[0] is not None:",
    "     while True:",
    "      s._upd();dx,dy=s._dxy(False);tr=math.hypot(dx,dy) if s.mec else abs(dy)",
    "      rm=dist_cm-tr",
    "      if rm<=0.25:break",
    "      s.car_step(target_yaw,dg,sp*min(1.0,max(0.35,rm/4.0)));time.sleep_ms(12)",
    "    else:",
    "     ms=int((dist_cm/((sp/360.0)*s.wc))*1000.0);t0=time.ticks_ms()",
    "     while time.ticks_diff(time.ticks_ms(),t0)<ms:s.car_step(target_yaw,dg,sp);time.sleep_ms(12)",
    "  finally:s.stop_car();s._upd()"
  ]},
  car_turn: { deps: ['_upd', 'get_yaw', 'get_imu_yaw', 'stop_car', '_set_wheels', '_w'], code: [
    " def car_turn(s,mode='abs',deg=90,max_speed_dps=220,tol=0.45,timeout_ms=5000):",
    "  import time;s._upd();m=str(mode);cur=s.get_yaw(False);d=float(deg)",
    "  if m=='abs':ty=cur+s._w(d-cur)",
    "  elif m=='right':ty=cur+abs(d)",
    "  elif m=='left':ty=cur-abs(d)",
    "  else:ty=cur+d",
    "  s.ty=ty;ms=max(55.0,min(480.0,abs(float(max_speed_dps))));t0=time.ticks_ms()",
    "  if s.motor is not None:",
    "   for _ in range(2):",
    "    s._upd();er=ty-s.get_yaw(False)",
    "    if abs(er)<=float(tol):break",
    "    wdeg=int(round(abs(er)*(s.ax/s.wd)*s.tg))",
    "    if wdeg<1:break",
    "    sp=int(max(55.0,min(ms,abs(er)*4.5+35.0)));sgn=1 if er>0 else -1",
    "    try:",
    "     signs=[1,-1,1,-1] if s.mec else [1,-1]",
    "     for mid in s.ids:",
    "      try:s.motor.set_mode(2,mid);time.sleep_ms(4)",
    "      except Exception:s.motor.set_mode(2);time.sleep_ms(4)",
    "     for i,mid in enumerate(s.ids):s.motor.set_position_speed(mid,wdeg*sgn*signs[i]*s.dirs[i],sp);time.sleep_ms(5)",
    "     wt=int((wdeg/float(sp))*1000.0)+120;w0=time.ticks_ms()",
    "     while time.ticks_diff(time.ticks_ms(),w0)<wt:s._upd();s.get_imu_yaw();time.sleep_ms(12)",
    "    except Exception:break",
    "  ok=0;le=0.0;it=0.0",
    "  try:",
    "   while time.ticks_diff(time.ticks_ms(),t0)<int(timeout_ms):",
    "    s._upd();er=ty-s.get_yaw(False);dr=er-le;le=er",
    "    if abs(er)<=float(tol):",
    "     s.stop_car();ok+=1",
    "     if ok>=2:break",
    "    else:",
    "     ok=0;it=max(-30.0,min(30.0,it+er));sp=max(42.0,min(ms,abs(4.8*er+0.35*it+1.2*dr)))",
    "     sgn=1.0 if er>0 else -1.0",
    "     if s.mec:s._set_wheels([sp*sgn,-sp*sgn,sp*sgn,-sp*sgn])",
    "     else:s._set_wheels([sp*sgn,-sp*sgn])",
    "    time.sleep_ms(12)",
    "  finally:s.stop_car();s._upd()"
  ]},
  _ep: { deps: [], code: [
    " def _ep(s,addr=0x40):",
    "  if s.pca is not None:return s.pca",
    "  import board,time,math;from machine import I2C,SoftI2C,Pin;bus=None",
    "  try:",
    "   hw=I2C(0,scl=Pin(1),sda=Pin(2),freq=100000);board.i2c=hw",
    "   if addr in hw.scan():bus=hw",
    "  except Exception:pass",
    "  if bus is None:",
    "   sw=SoftI2C(scl=Pin(2),sda=Pin(1),freq=100000)",
    "   if addr in sw.scan():bus=sw",
    "  if bus is None:raise OSError('PCA9685 0x40 not found')",
    "  for b in ((0,0),(1,4),(0,1)):bus.writeto(addr,bytearray(b))",
    "  time.sleep_ms(5);bus.writeto(addr,bytearray([0]));m1=bus.readfrom(addr,1)[0]&~0x10;bus.writeto(addr,bytearray([0,m1]));time.sleep_ms(5)",
    "  ps=int(math.floor(25000000.0/4096.0/50.0-0.5))",
    "  for b in ((0,(m1&0x7F)|0x10),(0xFE,ps),(0,m1)):bus.writeto(addr,bytearray(b))",
    "  time.sleep_ms(5);bus.writeto(addr,bytearray([0,m1|0x80]));s.pca=bus;return bus"
  ]},
  pca_set_pwm: { deps: ['_ep'], code: [
    " def pca_set_pwm(s,ch,on,off,addr=0x40):",
    "  bus=s._ep(addr);b=0x06+4*int(ch)",
    "  for k,v in ((b,on&0xFF),(b+1,on>>8),(b+2,off&0xFF),(b+3,off>>8)):bus.writeto(addr,bytearray([k,v]))"
  ]},
  pca_act: { deps: ['pca_set_pwm'], code: [
    " def pca_act(s,act='set',ch=0,deg=90):",
    "  if str(act)=='release':",
    "   try:s.pca_set_pwm(ch,0,0)",
    "   except OSError:s.pca=None",
    "  else:",
    "   d=max(0.0,min(180.0,float(deg)));tk=int((500.0+(2000.0*d/180.0))*4096.0/20000.0)",
    "   try:s.pca_set_pwm(ch,0,tk)",
    "   except OSError:s.pca=None;s.pca_set_pwm(ch,0,tk)"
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

class FutureLiteImuCarExtension {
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
            b.svgPath_.setAttribute('fill', b.colour_ || '#00B4D8');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#0077B6');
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
    gen.definitions_['kb_lite_imu_car_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['UART_PORT', 'MOTOR_ID', 'DIR_SIGN', 'YAW_SIGN_MENU', 'LITE_HEADING_MODE', 'RESET_ACT', 'MOVE_DIR', 'MOVE_UNIT', 'TURN_MODE', 'METRIC', 'PCA_ACT', 'PCA_CH'];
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

    regCmd('carInit', ['init_car'], (g, b) => `_kb_lite_car.init_car(${this._getStrArg(g, b, 'UART', 'uart0')}, ${this._getNumArg(g, b, 'LEFT_ID', 1)}, ${this._getNumArg(g, b, 'LEFT_DIR', -1)}, ${this._getNumArg(g, b, 'RIGHT_ID', 2)}, ${this._getNumArg(g, b, 'RIGHT_DIR', 1)}, ${this._getNumArg(g, b, 'WHEEL_CM', 6.6)}, ${this._getNumArg(g, b, 'AXLE_CM', 14.2)}, ${this._getNumArg(g, b, 'TURN_GAIN', 1.0)}, ${this._getNumArg(g, b, 'YAW_SIGN', 1)}, ${this._getNumArg(g, b, 'MODE', 0)})`);
    regCmd('mecInit', ['init_mec'], (g, b) => `_kb_lite_car.init_mec(${this._getStrArg(g, b, 'UART', 'uart0')}, ${this._getNumArg(g, b, 'FL', 1)}, ${this._getNumArg(g, b, 'FL_DIR', -1)}, ${this._getNumArg(g, b, 'FR', 2)}, ${this._getNumArg(g, b, 'FR_DIR', 1)}, ${this._getNumArg(g, b, 'RL', 3)}, ${this._getNumArg(g, b, 'RL_DIR', -1)}, ${this._getNumArg(g, b, 'RR', 4)}, ${this._getNumArg(g, b, 'RR_DIR', 1)}, ${this._getNumArg(g, b, 'WHEEL_CM', 6.0)}, ${this._getNumArg(g, b, 'AXLE_CM', 16.0)}, ${this._getNumArg(g, b, 'TURN_GAIN', 1.0)}, ${this._getNumArg(g, b, 'YAW_SIGN', 1)}, ${this._getNumArg(g, b, 'MODE', 0)})`);
    regCmd('carReset', ['car_reset'], (g, b) => `_kb_lite_car.car_reset(${this._getStrArg(g, b, 'ACTION', 'both')})`);
    regCmd('carSetPid', ['set_pid'], (g, b) => `_kb_lite_car.set_pid(${this._getNumArg(g, b, 'KP', 8.0)}, ${this._getNumArg(g, b, 'KI', 0.05)}, ${this._getNumArg(g, b, 'KD', 1.2)}, ${this._getNumArg(g, b, 'TURN_GAIN', 1.0)})`);

    regCmd('carMove', ['car_move'], (g, b) => `_kb_lite_car.car_move(${this._getNumArg(g, b, 'YAW', 0)}, ${this._getNumArg(g, b, 'DIR', 0)}, ${this._getNumArg(g, b, 'VAL', 20)}, ${this._getStrArg(g, b, 'UNIT', 'cm')}, ${this._getNumArg(g, b, 'SPEED', 240)})`);
    regCmd('carStep', ['car_step'], (g, b) => `_kb_lite_car.car_step(${this._getNumArg(g, b, 'YAW', 0)}, ${this._getNumArg(g, b, 'DIR', 0)}, ${this._getNumArg(g, b, 'SPEED', 240)})`);
    regCmd('carTurn', ['car_turn'], (g, b) => `_kb_lite_car.car_turn(${this._getStrArg(g, b, 'MODE', 'abs')}, ${this._getNumArg(g, b, 'DEG', 90)}, ${this._getNumArg(g, b, 'SPEED', 220)})`);
    regCmd('carStop', ['stop_car'], () => `_kb_lite_car.stop_car()`);

    regRep('carGetMetric', ['get_metric'], (g, b) => `_kb_lite_car.get_metric(${this._getStrArg(g, b, 'METRIC', 'yaw')})`);
    regCmd('pcaServo', ['pca_act'], (g, b) => `_kb_lite_car.pca_act(${this._getStrArg(g, b, 'ACTION', 'set')}, ${this._getNumArg(g, b, 'CH', 0)}, ${this._getNumArg(g, b, 'DEG', 90)})`);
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

  async _execRepl(pyLine, isReporter = false, timeout = 5000) {
    const board = this._getConnectedBoard();
    if (!board) return isReporter ? 0 : undefined;
    try {
      if (board.repl) {
        const check = await board.repl.execLine("print('$tmp=', getattr(globals().get('_kb_lite_car'), '_v', 0)==21)\r\n", 2000);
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
      console.warn('[futureLiteImuCar REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: 'LiteAI航向車控',
      masterExt: 'futureboard-lite-mpy',
      color1: '#00B4D8',
      color2: '#0096C7',
      color3: '#0077B6',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. 底盤與 6軸IMU 初始化 (雙輪差速 / 四輪麥輪，電機 ID 1~8)' },
        {
          opcode: 'carInit',
          blockType: 'command',
          text: '初始化 雙輪差速車 串口[UART] 左輪[LEFT_ID]([LEFT_DIR]) 右輪[RIGHT_ID]([RIGHT_DIR]) 輪徑[WHEEL_CM]cm 輪距[AXLE_CM]cm 轉向係數[TURN_GAIN] 極性[YAW_SIGN] 模式[MODE]',
          arguments: {
            UART: { type: 'string', menu: 'UART_PORT', defaultValue: 'uart0' },
            LEFT_ID: { type: 'string', menu: 'MOTOR_ID', defaultValue: '1' },
            LEFT_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '-1' },
            RIGHT_ID: { type: 'string', menu: 'MOTOR_ID', defaultValue: '2' },
            RIGHT_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '1' },
            WHEEL_CM: { type: 'number', defaultValue: 6.6 },
            AXLE_CM: { type: 'number', defaultValue: 14.2 },
            TURN_GAIN: { type: 'number', defaultValue: 1.0 },
            YAW_SIGN: { type: 'string', menu: 'YAW_SIGN_MENU', defaultValue: '1' },
            MODE: { type: 'string', menu: 'LITE_HEADING_MODE', defaultValue: '0' }
          }
        },
        {
          opcode: 'mecInit',
          blockType: 'command',
          text: '初始化 四輪麥輪車 串口[UART] 左前[FL]([FL_DIR]) 右前[FR]([FR_DIR]) 左後[RL]([RL_DIR]) 右後[RR]([RR_DIR]) 輪徑[WHEEL_CM]cm 輪距[AXLE_CM]cm 轉向係數[TURN_GAIN] 極性[YAW_SIGN] 模式[MODE]',
          arguments: {
            UART: { type: 'string', menu: 'UART_PORT', defaultValue: 'uart0' },
            FL: { type: 'string', menu: 'MOTOR_ID', defaultValue: '1' },
            FL_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '-1' },
            FR: { type: 'string', menu: 'MOTOR_ID', defaultValue: '2' },
            FR_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '1' },
            RL: { type: 'string', menu: 'MOTOR_ID', defaultValue: '3' },
            RL_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '-1' },
            RR: { type: 'string', menu: 'MOTOR_ID', defaultValue: '4' },
            RR_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '1' },
            WHEEL_CM: { type: 'number', defaultValue: 6.0 },
            AXLE_CM: { type: 'number', defaultValue: 16.0 },
            TURN_GAIN: { type: 'number', defaultValue: 1.0 },
            YAW_SIGN: { type: 'string', menu: 'YAW_SIGN_MENU', defaultValue: '1' },
            MODE: { type: 'string', menu: 'LITE_HEADING_MODE', defaultValue: '0' }
          }
        },
        {
          opcode: 'carReset',
          blockType: 'command',
          text: '校準與重置 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'RESET_ACT', defaultValue: 'both' }
          }
        },
        {
          opcode: 'carSetPid',
          blockType: 'command',
          text: '設定控制參數 航向Kp[KP] Ki[KI] Kd[KD] 轉向係數[TURN_GAIN]',
          arguments: {
            KP: { type: 'number', defaultValue: 8.0 },
            KI: { type: 'number', defaultValue: 0.05 },
            KD: { type: 'number', defaultValue: 1.2 },
            TURN_GAIN: { type: 'number', defaultValue: 1.0 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. 航向鎖定移動、麥輪全向平移與精準轉向' },
        {
          opcode: 'carMove',
          blockType: 'command',
          text: '鎖定航向[YAW]° [DIR] [VAL][UNIT] 速度[SPEED]度/秒',
          arguments: {
            YAW: { type: 'number', defaultValue: 0 },
            DIR: { type: 'string', menu: 'MOVE_DIR', defaultValue: '0' },
            VAL: { type: 'number', defaultValue: 20 },
            UNIT: { type: 'string', menu: 'MOVE_UNIT', defaultValue: 'cm' },
            SPEED: { type: 'number', defaultValue: 240 }
          }
        },
        {
          opcode: 'carStep',
          blockType: 'command',
          text: '持續鎖定航向[YAW]° [DIR] (放入重複迴圈) 速度[SPEED]度/秒',
          arguments: {
            YAW: { type: 'number', defaultValue: 0 },
            DIR: { type: 'string', menu: 'MOVE_DIR', defaultValue: '0' },
            SPEED: { type: 'number', defaultValue: 240 }
          }
        },
        {
          opcode: 'carTurn',
          blockType: 'command',
          text: '精準原地轉向 [MODE] [DEG]° 最大速度[SPEED]度/秒',
          arguments: {
            MODE: { type: 'string', menu: 'TURN_MODE', defaultValue: 'abs' },
            DEG: { type: 'number', defaultValue: 90 },
            SPEED: { type: 'number', defaultValue: 220 }
          }
        },
        {
          opcode: 'carStop',
          blockType: 'command',
          text: '停止全部編碼馬達',
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. IMU / 里程回授 與 PCA9685 16路舵機' },
        {
          opcode: 'carGetMetric',
          blockType: 'reporter',
          text: '取得小車數值 [METRIC]',
          arguments: {
            METRIC: { type: 'string', menu: 'METRIC', defaultValue: 'yaw' }
          }
        },
        {
          opcode: 'pcaServo',
          blockType: 'command',
          text: 'PCA9685 舵機 [ACTION] 通道[CH] 角度[DEG]°',
          arguments: {
            ACTION: { type: 'string', menu: 'PCA_ACT', defaultValue: 'set' },
            CH: { type: 'string', menu: 'PCA_CH', defaultValue: '0' },
            DEG: { type: 'number', defaultValue: 90 }
          }
        }
      ],
      menus: {
        UART_PORT: {
          acceptReporters: true,
          items: [
            { text: 'uart0 (GPIO44/43)', value: 'uart0' },
            { text: 'uart1', value: 'uart1' }
          ]
        },
        MOTOR_ID: {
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
        DIR_SIGN: {
          acceptReporters: true,
          items: [
            { text: '逆時針 (-1)', value: '-1' },
            { text: '順時針 (+1)', value: '1' }
          ]
        },
        YAW_SIGN_MENU: {
          acceptReporters: true,
          items: [
            { text: '正向 (+1)', value: '1' },
            { text: '反向 (-1)', value: '-1' }
          ]
        },
        LITE_HEADING_MODE: {
          acceptReporters: true,
          items: [
            { text: '板載 6軸IMU 陀螺儀 (推薦)', value: '0' },
            { text: '編碼器差速航向', value: '1' },
            { text: 'IMU+編碼器融合', value: '2' }
          ]
        },
        RESET_ACT: {
          acceptReporters: true,
          items: [
            { text: '同時重置航向角(0°)與距離(0cm)', value: 'both' },
            { text: '靜置校準 6軸IMU 並歸零', value: 'cal_all' },
            { text: '僅重置航向角基準為 0°', value: 'heading' },
            { text: '僅重置行駛距離為 0 cm', value: 'encoders' }
          ]
        },
        MOVE_DIR: {
          acceptReporters: true,
          items: [
            { text: '前進 (0°)', value: '0' },
            { text: '後退 (180°)', value: '180' },
            { text: '右平移 (麥輪 90°)', value: '90' },
            { text: '左平移 (麥輪 -90°)', value: '-90' },
            { text: '右前斜移 (麥輪 45°)', value: '45' },
            { text: '左前斜移 (麥輪 -45°)', value: '-45' },
            { text: '右後斜移 (麥輪 135°)', value: '135' },
            { text: '左後斜移 (麥輪 -135°)', value: '-135' }
          ]
        },
        MOVE_UNIT: {
          acceptReporters: true,
          items: [
            { text: 'cm (距離)', value: 'cm' },
            { text: 'mm (距離)', value: 'mm' },
            { text: '秒 (時間)', value: 'sec' },
            { text: 'ms (毫秒)', value: 'ms' }
          ]
        },
        TURN_MODE: {
          acceptReporters: true,
          items: [
            { text: '右轉 (順時針)', value: 'right' },
            { text: '左轉 (逆時針)', value: 'left' },
            { text: '至絕對航向角 (最短路徑)', value: 'abs' },
            { text: '相對旋轉 (+右 / -左)', value: 'rel' }
          ]
        },
        METRIC: {
          acceptReporters: true,
          items: [
            { text: '主航向角 Yaw (°)', value: 'yaw' },
            { text: 'IMU 航向角 (°)', value: 'imu_yaw' },
            { text: '編碼器差速航向角 (°)', value: 'enc_yaw' },
            { text: '已行駛距離 (cm)', value: 'dist_cm' },
            { text: '麥輪橫向平移距離 X (cm)', value: 'strafe_cm' },
            { text: 'IMU 俯仰角 Pitch (°)', value: 'pitch' },
            { text: 'IMU 橫滾角 Roll (°)', value: 'roll' },
            { text: '陀螺儀 X 角速度 (°/s)', value: 'gx' },
            { text: '陀螺儀 Y 角速度 (°/s)', value: 'gy' },
            { text: '陀螺儀 Z 角速度 (°/s)', value: 'gz' }
          ]
        },
        PCA_ACT: {
          acceptReporters: true,
          items: [
            { text: '轉至角度 (0~180°)', value: 'set' },
            { text: '釋放扭力', value: 'release' }
          ]
        },
        PCA_CH: {
          acceptReporters: true,
          items: Array.from({ length: 16 }, (_, i) => ({ text: `S${i} (CH${i})`, value: String(i) }))
        }
      }
    };
  }

  carInit(args) {
    return this._execRepl(
      `_kb_lite_car.init_car(${this._pyQuote((args && args.UART) || 'uart0')}, ${Number((args && args.LEFT_ID) || 1)}, ${Number((args && args.LEFT_DIR) || -1)}, ${Number((args && args.RIGHT_ID) || 2)}, ${Number((args && args.RIGHT_DIR) || 1)}, ${Number((args && args.WHEEL_CM) || 6.6)}, ${Number((args && args.AXLE_CM) || 14.2)}, ${Number((args && args.TURN_GAIN) || 1.0)}, ${Number((args && args.YAW_SIGN) || 1)}, ${Number((args && args.MODE) ?? 0)})`,
      false, 4500
    );
  }
  mecInit(args) {
    return this._execRepl(
      `_kb_lite_car.init_mec(${this._pyQuote((args && args.UART) || 'uart0')}, ${Number((args && args.FL) || 1)}, ${Number((args && args.FL_DIR) || -1)}, ${Number((args && args.FR) || 2)}, ${Number((args && args.FR_DIR) || 1)}, ${Number((args && args.RL) || 3)}, ${Number((args && args.RL_DIR) || -1)}, ${Number((args && args.RR) || 4)}, ${Number((args && args.RR_DIR) || 1)}, ${Number((args && args.WHEEL_CM) || 6.0)}, ${Number((args && args.AXLE_CM) || 16.0)}, ${Number((args && args.TURN_GAIN) || 1.0)}, ${Number((args && args.YAW_SIGN) || 1)}, ${Number((args && args.MODE) ?? 0)})`,
      false, 5000
    );
  }
  carReset(args) { return this._execRepl(`_kb_lite_car.car_reset(${this._pyQuote((args && args.ACTION) || 'both')})`, false, 4500); }
  carSetPid(args) {
    return this._execRepl(
      `_kb_lite_car.set_pid(${Number((args && args.KP) || 8.0)}, ${Number((args && args.KI) || 0.05)}, ${Number((args && args.KD) || 1.2)}, ${Number((args && args.TURN_GAIN) || 1.0)})`
    );
  }
  carMove(args) {
    const val = Number((args && args.VAL) || 20);
    const unit = String((args && args.UNIT) || 'cm');
    const dps = Math.max(20, Math.abs(Number((args && args.SPEED) || 240)));
    let estMs = 6000;
    if (unit === 'sec') estMs = Math.ceil(Math.abs(val) * 1000) + 3000;
    else if (unit === 'ms') estMs = Math.ceil(Math.abs(val)) + 3000;
    else estMs = Math.ceil((Math.abs(unit === 'mm' ? val / 10 : val) / ((dps / 360) * 18.8)) * 1000) + 3500;
    return this._execRepl(
      `_kb_lite_car.car_move(${Number((args && args.YAW) || 0)}, ${Number((args && args.DIR) || 0)}, ${val}, ${this._pyQuote(unit)}, ${dps})`,
      false, estMs
    );
  }
  carStep(args) {
    return this._execRepl(`_kb_lite_car.car_step(${Number((args && args.YAW) || 0)}, ${Number((args && args.DIR) || 0)}, ${Number((args && args.SPEED) || 240)})`);
  }
  carTurn(args) {
    return this._execRepl(
      `_kb_lite_car.car_turn(${this._pyQuote((args && args.MODE) || 'abs')}, ${Number((args && args.DEG) || 90)}, ${Number((args && args.SPEED) || 220)})`,
      false, 6500
    );
  }
  carStop() { return this._execRepl('_kb_lite_car.stop_car()'); }
  carGetMetric(args) { return this._execRepl(`_kb_lite_car.get_metric(${this._pyQuote((args && args.METRIC) || 'yaw')})`, true); }
  pcaServo(args) {
    return this._execRepl(`_kb_lite_car.pca_act(${this._pyQuote((args && args.ACTION) || 'set')}, ${Number((args && args.CH) || 0)}, ${Number((args && args.DEG) || 90)})`);
  }
}

module.exports = FutureLiteImuCarExtension;
