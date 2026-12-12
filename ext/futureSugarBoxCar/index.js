/* 未來板 (FutureBoard ESP32) + 方糖盒 (SugarBox) 雙輪差速 / 四輪麥克納姆輪航向車控擴展插件 v2.3.0
 * 支援：
 *   1. 雙輪差速車 (2WD) 與 四輪麥克納姆輪全向車 (4WD Mecanum，支援前進/後退/左右平移/斜向/任意角度向量移動＋航向鎖定)
 *   2. 串列編碼馬達 ID 1~8 號全支援
 *   3. 輪直徑與慣性前饋煞車補償 + 馬達同步跟隨修正，高速 (420~650 度/秒) 到位即轉即走不衝過頭
 */
const EXT_ID = 'futureSugarBoxCar';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#0B7A6B"/><circle cx="64" cy="64" r="44" fill="#072227" stroke="#4AE2C0" stroke-width="6"/><polygon points="64,22 50,78 64,68 78,78" fill="#FFD60A"/><circle cx="64" cy="64" r="6" fill="#FFFFFF"/></svg>';
const menuIconURI = 'data:image/svg+xml;utf8,' + encodeURIComponent(iconSvg);

const MPY_VER = 33;
const MPY_HEADER = [
  "class _KBSugarBoxHeadingCar:",
  ` _v=${MPY_VER}`,
  " def __init__(s):",
  "  s.em=s.ml=s.mr=None;s.mec=False;s.ids=[1,2];s.dirs=[-1,1];s.p=[None,None];s.a=[0.0,0.0];s.a0=[0.0,0.0]",
  "  s.wd,s.wc,s.ax,s.tg,s.uc=6.6,20.7345,14.2,1.0,False",
  "  s.kpy,s.kiy,s.kdy,s.kpe=6.0,0.08,1.5,2.2;s.yz=s.ho=s.fy=s.iy=s.le=s.ty=0.0"
];
const MPY_FOOTER = ["_kb_sb_car=_KBSugarBoxHeadingCar()"];
const MPY_METHODS = {
  _w: { deps: [], code: [
    " def _w(s,d):return((float(d)+180.0)%360.0)-180.0"
  ]},
  _rh: { deps: [], code: [
    " def _rh(s):",
    "  try:from future import sensor as _f;return float(_f.heading())%360.0",
    "  except Exception:return 0.0"
  ]},
  _init_hw: { deps: ['_upd', 'sb_reset'], code: [
    " def _init_hw(s,ids,dirs,wheel_cm,axle_cm,use_comp,turn_gain,mec):",
    "  import math,time",
    "  s.mec=bool(mec);s.ids=[int(x) for x in ids];s.dirs=[1 if int(x)>=0 else -1 for x in dirs]",
    "  n=len(s.ids);s.p=[None]*n;s.a=[0.0]*n;s.a0=[0.0]*n",
    "  s.wd=max(1.0,float(wheel_cm));s.wc=math.pi*s.wd;s.ax=max(1.0,float(axle_cm));s.tg=max(0.1,float(turn_gain));s.uc=bool(int(use_comp))",
    "  try:",
    "   from encoderMotor import EncoderMotor;em=EncoderMotor('P2','P12',timeout_ms=25);s.em=em;s.ml=s.mr=None",
    "   for mid in s.ids:",
    "    try:em.quick_query(mid);time.sleep_ms(8);em.set_mode(2,mid);time.sleep_ms(6)",
    "    except Exception:pass",
    "   try:em.set_mode(2,0xFD);time.sleep_ms(6)",
    "   except Exception:pass",
    "  except Exception:",
    "   s.em=None",
    "   if not s.mec:",
    "    import sugarbox;s.ml=sugarbox.EMotor(s.ids[0]);s.mr=sugarbox.EMotor(s.ids[1])",
    "  s._upd();s.sb_reset('both')"
  ]},
  sb_init: { deps: ['_init_hw'], code: [
    " def sb_init(s,l_port=1,l_dir=-1,r_port=2,r_dir=1,wheel_cm=6.6,axle_cm=14.2,use_comp=0,turn_gain=1.0):",
    "  s._init_hw([l_port,r_port],[l_dir,r_dir],wheel_cm,axle_cm,use_comp,turn_gain,False)"
  ]},
  sb_mec_init: { deps: ['_init_hw'], code: [
    " def sb_mec_init(s,fl=1,fl_dir=-1,fr=2,fr_dir=1,rl=3,rl_dir=-1,rr=4,rr_dir=1,wheel_cm=6.0,axle_cm=16.0,use_comp=0,turn_gain=1.0):",
    "  s._init_hw([fl,fr,rl,rr],[fl_dir,fr_dir,rl_dir,rr_dir],wheel_cm,axle_cm,use_comp,turn_gain,True)"
  ]},
  sb_set_pid: { deps: [], code: [
    " def sb_set_pid(s,kp_yaw,ki_yaw,kd_yaw,kp_enc,turn_gain=None):",
    "  s.kpy,s.kiy,s.kdy,s.kpe=float(kp_yaw),float(ki_yaw),float(kd_yaw),float(kp_enc)",
    "  if turn_gain is not None:s.tg=max(0.1,float(turn_gain))",
    "  s.iy=s.le=0.0"
  ]},
  _upd: { deps: ['_w'], code: [
    " def _upd(s):",
    "  import time",
    "  if s.em is None and s.ml is None:return",
    "  try:",
    "   if s.em is not None:",
    "    for i,mid in enumerate(s.ids):",
    "     pv=s.em.get_position(mid);time.sleep_ms(2)",
    "     if pv is not None:",
    "      pv=float(pv)",
    "      if s.p[i] is None:s.p[i]=pv",
    "      d=pv-s.p[i]",
    "      if abs(d)>180.0:d=s._w(d)",
    "      s.p[i]=pv;s.a[i]+=d*s.dirs[i]",
    "   else:",
    "    for i,m in enumerate((s.ml,s.mr)):",
    "     pv=float(m.get_degree())",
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
  sb_reset: { deps: ['_upd', '_lr', '_rh'], code: [
    " def sb_reset(s,act='both'):",
    "  import math,time;s._upd();a=str(act)",
    "  if a in ('heading','both'):",
    "   al,ar=s._lr();s.ho=al-ar;ss=sc=0.0",
    "   for _ in range(5):h=s._rh();ss+=math.sin(math.radians(h));sc+=math.cos(math.radians(h));time.sleep_ms(10)",
    "   s.yz=math.degrees(math.atan2(ss,sc))%360.0;s.fy=s.iy=s.le=s.ty=0.0",
    "  if a in ('encoders','both'):",
    "   s.a0=[x for x in s.a]"
  ]},
  sb_get_compass_yaw: { deps: ['_w', '_rh'], code: [
    " def sb_get_compass_yaw(s):",
    "  raw=s._w(s._rh()-s.yz);s.fy=s._w(s.fy+0.35*s._w(raw-s.fy));return round(s.fy,2)"
  ]},
  sb_get_enc_yaw: { deps: ['_upd', '_lr'], code: [
    " def sb_get_enc_yaw(s,refresh=False):",
    "  if refresh:s._upd()",
    "  al,ar=s._lr();dn=2.0*(s.ax/s.wd)*s.tg",
    "  return round(((al-ar)-s.ho)/dn,2) if dn>0 else 0.0"
  ]},
  sb_get_fused_yaw: { deps: ['sb_get_enc_yaw', 'sb_get_compass_yaw', '_w'], code: [
    " def sb_get_fused_yaw(s,refresh=False):",
    "  ey=s.sb_get_enc_yaw(refresh)",
    "  if not s.uc:return ey",
    "  try:from future import sensor as _f;ok=(getattr(_f,'mid_x',0)!=0)or(getattr(_f,'mid_y',0)!=0)",
    "  except Exception:ok=False",
    "  if not ok:return ey",
    "  df=s._w(s.sb_get_compass_yaw()-ey)",
    "  return ey if abs(df)>20.0 else round(ey+0.15*df,2)"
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
  sb_get_metric: { deps: ['sb_get_fused_yaw', 'sb_get_enc_yaw', 'sb_get_compass_yaw', '_dxy', '_w'], code: [
    " def sb_get_metric(s,m='fused_yaw'):",
    "  import math;k=str(m)",
    "  if k=='fused_yaw':return round(s._w(s.sb_get_fused_yaw(True)),2)",
    "  if k=='enc_yaw':return round(s._w(s.sb_get_enc_yaw(True)),2)",
    "  if k=='comp_yaw':return s.sb_get_compass_yaw()",
    "  dx,dy=s._dxy(True)",
    "  if k=='strafe_cm':return round(dx,2)",
    "  if k=='dist_cm':return round(math.hypot(dx,dy),2) if s.mec else round(dy,2)",
    "  return 0.0"
  ]},
  _set_wheels: { deps: ['sb_init'], code: [
    " def _set_wheels(s,spds):",
    "  import time",
    "  if s.em is None and s.ml is None:s.sb_init()",
    "  mx=max([abs(float(v)) for v in spds]+[1.0])",
    "  sc=750.0/mx if mx>750.0 else 1.0",
    "  if s.em is not None:",
    "   for i,mid in enumerate(s.ids):",
    "    v=int(float(spds[i])*sc*s.dirs[i])",
    "    s.em.set_speed(mid,v,0);time.sleep_ms(2)",
    "  elif s.ml is not None:",
    "   s.ml.run(speed=(float(spds[0])*sc*s.dirs[0])/6.0)",
    "   s.mr.run(speed=(float(spds[1])*sc*s.dirs[1])/6.0)"
  ]},
  sb_stop: { deps: [], code: [
    " def sb_stop(s):",
    "  import time",
    "  if s.em is not None:",
    "   for mid in s.ids:s.em.set_speed(mid,0,0);time.sleep_ms(2)",
    "  elif s.ml is not None:s.ml.stop();s.mr.stop()"
  ]},
  sb_step: { deps: ['_upd', 'sb_get_fused_yaw', '_set_wheels', 'sb_stop', '_w'], code: [
    " def sb_step(s,target_yaw=0.0,dir_deg=0.0,speed_dps=240,sync=False):",
    "  import math",
    "  sp=float(speed_dps)",
    "  if sp==0:s.sb_stop();return",
    "  s._upd()",
    "  ey=s._w(float(target_yaw)-s.sb_get_fused_yaw(False));s.iy=max(-120.0,min(120.0,s.iy+ey));dy=ey-s.le;s.le=ey",
    "  c=s.kpy*ey+s.kiy*s.iy+s.kdy*dy;mc=max(60.0,abs(sp)*0.65);c=max(-mc,min(mc,c))",
    "  r=math.radians(float(dir_deg));vy=sp*math.cos(r);vx=sp*math.sin(r)",
    "  base=[vy+vx,vy-vx,vy-vx,vy+vx] if s.mec else [vy,vy]",
    "  cw=[c,-c,c,-c] if s.mec else [c,-c]",
    "  if sync and s.mec and abs(ey)<4.0:",
    "   mb=max([abs(x) for x in base]+[1.0]);rt=[x/mb for x in base];ds=[s.a[i]-s.a0[i] for i in range(len(base))]",
    "   dn=sum([x*x for x in rt])",
    "   if dn>1e-3:",
    "    pv=sum([ds[i]*rt[i] for i in range(len(base))])/dn;sm=min(55.0,abs(sp)*0.25)",
    "    for i in range(len(base)):cw[i]+=max(-sm,min(sm,1.8*(pv*rt[i]-ds[i])))",
    "  s._set_wheels([base[i]+cw[i] for i in range(len(base))])"
  ]},
  sb_move: { deps: ['sb_reset', '_dxy', 'sb_step', 'sb_stop', '_upd', 'sb_get_fused_yaw'], code: [
    " def sb_move(s,yaw_mode='abs',target_yaw=0.0,dir_deg=0.0,val=20,unit='cm',speed_dps=240):",
    "  import math,time;v=float(val);sp=abs(float(speed_dps));dg=float(dir_deg)",
    "  if v==0 or sp==0:return",
    "  if v<0:dg=(dg+180.0)%360.0;v=abs(v)",
    "  s.sb_reset('encoders');s.iy=s.le=0.0",
    "  ty=float(target_yaw) if str(yaw_mode)=='abs' else s.sb_get_fused_yaw(False)+float(target_yaw);s.ty=ty",
    "  wd_r=s.wd/6.6;v_cm=(sp/360.0)*s.wc;t_lag=(0.095 if s.mec else 0.065)*(0.65+0.35*wd_r)",
    "  bz=max(2.5,v_cm*t_lag*2.0+(v_cm*v_cm)/(2.0*max(80.0,135.0/(wd_r*wd_r))))",
    "  ms_min=max(38.0,min(90.0,sp*0.22));acc=1600.0/max(0.7,wd_r);csp=min(sp,max(65.0,ms_min))",
    "  try:",
    "   if str(unit)=='sec':",
    "    ms=int(v*1000.0);t0=lt=time.ticks_ms()",
    "    while time.ticks_diff(time.ticks_ms(),t0)<ms:",
    "     now=time.ticks_ms();dt=max(0.01,time.ticks_diff(now,lt)/1000.0);lt=now",
    "     csp=min(sp,csp+acc*dt);s.sb_step(ty,dg,csp,True);time.sleep_ms(2)",
    "   else:",
    "    ltr=0.0;lt=time.ticks_ms();vm=0.0",
    "    while True:",
    "     now=time.ticks_ms();dt=max(0.01,time.ticks_diff(now,lt)/1000.0);lt=now",
    "     dx,dy=s._dxy(False);tr=math.hypot(dx,dy) if s.mec else abs(dy)",
    "     vm=0.6*((tr-ltr)/dt)+0.4*vm;ltr=tr",
    "     rm=v-tr;rm_p=rm-max(0.0,vm)*t_lag",
    "     if rm<=0.18 or (rm_p<=0.0 and rm<=max(1.0,min(3.5,vm*t_lag*1.2))):break",
    "     tsp=sp if rm_p>=bz else max(ms_min,sp*math.sqrt(max(0.0,rm_p)/bz))",
    "     csp=min(tsp,csp+acc*dt) if tsp>csp else tsp",
    "     s.sb_step(ty,dg,csp,True);time.sleep_ms(2)",
    "  finally:s.sb_stop();s._upd()"
  ]},
  sb_turn: { deps: ['_upd', 'sb_get_fused_yaw', 'sb_stop', '_set_wheels', '_w'], code: [
    " def sb_turn(s,mode='abs',deg=90,max_dps=200,tol=0.3,timeout_ms=5000):",
    "  import math,time;s._upd();m=str(mode);cur=s.sb_get_fused_yaw(False);d=float(deg)",
    "  base=s.ty if abs(s.ty-cur)<=4.0 else cur",
    "  if m=='abs':ty=cur+s._w(d-cur)",
    "  elif m=='right':ty=base+abs(d)",
    "  elif m=='left':ty=base-abs(d)",
    "  else:ty=base+d",
    "  s.ty=ty;mr=max(50.0,min(750.0,abs(float(max_dps))))",
    "  k_geo=s.wd/max(1.0,s.ax*s.tg);wd_r=s.wd/6.6",
    "  t_lag=(0.095 if s.mec else 0.065)*(0.65+0.35*wd_r)",
    "  alpha_r=260.0/max(0.6,wd_r**1.6);acc=1600.0/max(0.7,wd_r)",
    "  tout=max(int(timeout_ms),int((abs(ty-cur)/max(10.0,mr*k_geo))*1800.0+2500.0))",
    "  pol=[1.0,-1.0,1.0,-1.0] if s.mec else [1.0,-1.0];n=len(pol);a0=[s.a[i] for i in range(n)]",
    "  t0=lt=time.ticks_ms();t_fine=None;ly=cur;le=ty-cur;om=0.0;csp=min(mr,65.0)",
    "  try:",
    "   while time.ticks_diff(time.ticks_ms(),t0)<tout:",
    "    s._upd();now=time.ticks_ms();dt=max(0.01,time.ticks_diff(now,lt)/1000.0);lt=now",
    "    cy=s.sb_get_fused_yaw(False);om=0.6*((cy-ly)/dt)+0.4*om;ly=cy",
    "    er=ty-cy;ae=abs(er);er_p=er-om*t_lag",
    "    if ae<=float(tol) and abs(om)<=18.0:s.sb_stop();break",
    "    if ((er*le<0) and ae<=2.0) or ((er*om>0) and (er*er_p<=0) and ae<=max(2.8,min(6.5,abs(om)*t_lag*1.15))):",
    "     s.sb_stop();time.sleep_ms(26);s._upd();cy=s.sb_get_fused_yaw(False);ly=cy;om=0.0;er=ty-cy;ae=abs(er);csp=35.0",
    "     if ae<=0.45:break",
    "     if ae<=2.5 and t_fine is None:t_fine=time.ticks_ms()",
    "    le=er",
    "    if ae<=2.5:",
    "     if t_fine is None:t_fine=time.ticks_ms()",
    "     elif time.ticks_diff(time.ticks_ms(),t_fine)>=180:break",
    "     sp=max(18.0,min(85.0,(14.0*ae)/max(0.15,k_geo)))",
    "    else:",
    "     w_lim=math.sqrt(2.0*alpha_r*max(0.0,abs(er_p) if er*er_p>0 else 0.0))",
    "     tsp=max(30.0,min(mr,w_lim/max(0.15,k_geo)))",
    "     sp=min(tsp,csp+acc*dt) if tsp>csp else tsp",
    "    csp=sp;sgn=1.0 if er>0 else -1.0",
    "    prog=[(s.a[i]-a0[i])*pol[i] for i in range(n)];pa=sum(prog)/n;sm=min(85.0,sp*0.45)",
    "    spds=[(sp*sgn+max(-sm,min(sm,3.5*(pa-prog[i]))))*pol[i] for i in range(n)]",
    "    s._set_wheels(spds);time.sleep_ms(2)",
    "  finally:s.sb_stop();s._upd()"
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

class FutureSugarBoxCarExtension {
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
            b.svgPath_.setAttribute('fill', b.colour_ || '#0F9D8A');
            b.svgPath_.setAttribute('stroke', b.colourTertiary_ || '#085E52');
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

  _readMenuVal(tb) {
    if (!tb) return null;
    try {
      if (tb.inputList) {
        for (const inp of tb.inputList) {
          const fields = inp.fieldRow || [];
          // First pass: prefer actual dropdown fields (with menuGenerator_ or getOptions)
          for (const f of fields) {
            if (f && (f.menuGenerator_ || typeof f.getOptions === 'function')) {
              const v = typeof f.getValue === 'function' ? f.getValue() : f.value_;
              if (v !== undefined && v !== null && String(v) !== 'undefined') return v;
            }
          }
          // Second pass: any named field
          for (const f of fields) {
            if (f && f.name) {
              const v = typeof f.getValue === 'function' ? f.getValue() : f.value_;
              if (v !== undefined && v !== null && String(v) !== 'undefined') return v;
            }
          }
        }
      }
    } catch (e) {}
    return null;
  }

  _extractNum(v) {
    if (this._isInvalidCode(v)) return null;
    const s = String(v).trim();
    if (/^-?\d+(\.\d+)?$/.test(s)) return s;
    const m = s.match(/-?\d+(\.\d+)?/);
    return m ? m[0] : null;
  }

  _isInvalidCode(v) {
    if (v === undefined || v === null) return true;
    const s = String(v).trim();
    return !s || s === 'undefined' || s === '(undefined)' || s === 'null' || s === '(null)' || s === 'NaN' || s === 'ID';
  }

  _getNumArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) {
      const fv = block.getFieldValue(name);
      const n = this._extractNum(fv);
      if (n !== null) return n;
    }
    if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (tb) {
        if (tb.type && tb.type.includes('_menu_')) {
          const mv = this._readMenuVal(tb);
          const n = this._extractNum(mv);
          if (n !== null) return n;
          return String(defVal);
        }
        if (tb.type === 'math_number' && typeof tb.getFieldValue === 'function') {
          const n = this._extractNum(tb.getFieldValue('NUM'));
          if (n !== null) return n;
        }
      }
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (!this._isInvalidCode(v)) return v;
    }
    return String(defVal);
  }

  _getStrArg(gen, block, name, defVal) {
    if (block && block.getField && block.getField(name)) {
      const fv = block.getFieldValue(name);
      if (!this._isInvalidCode(fv)) return this._pyQuote(fv);
    }
    if (block && block.getInputTargetBlock) {
      const tb = block.getInputTargetBlock(name);
      if (!tb) return this._pyQuote(defVal);
      if (tb.type === 'text' && typeof tb.getFieldValue === 'function') {
        const tv = tb.getFieldValue('TEXT');
        return this._pyQuote(this._isInvalidCode(tv) ? defVal : tv);
      }
      if (tb.type && tb.type.includes('_menu_')) {
        const mv = this._readMenuVal(tb);
        if (!this._isInvalidCode(mv)) return this._pyQuote(mv);
      }
    }
    if (gen && gen.valueToCode && block) {
      const v = gen.valueToCode(block, name, gen.ORDER_NONE || 99);
      if (!this._isInvalidCode(v)) return v;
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
    gen.definitions_['kb_sugarbox_car_helper'] = buildMpyHelper(used);
  }

  _registerOnGenerator(gen) {
    if (!gen || this._hookedGens.has(gen)) return;
    this._hookedGens.add(gen);

    const menus = ['DIR_SIGN', 'SB_EM_PORT', 'SB_COMP_MODE', 'SB_RESET', 'SB_YAW_MODE', 'SB_MOVE_DIR', 'SB_MOVE_UNIT', 'SB_TURN_MODE', 'SB_METRIC'];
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

    regCmd('sbCarInit', ['sb_init'], (g, b) => `_kb_sb_car.sb_init(${this._getNumArg(g, b, 'L_PORT', 1)}, ${this._getNumArg(g, b, 'L_DIR', -1)}, ${this._getNumArg(g, b, 'R_PORT', 2)}, ${this._getNumArg(g, b, 'R_DIR', 1)}, ${this._getNumArg(g, b, 'WHEEL_CM', 6.6)}, ${this._getNumArg(g, b, 'AXLE_CM', 14.2)}, ${this._getNumArg(g, b, 'COMP', 0)}, ${this._getNumArg(g, b, 'TURN_GAIN', 1.0)})`);
    regCmd('sbMecanumInit', ['sb_mec_init'], (g, b) => `_kb_sb_car.sb_mec_init(${this._getNumArg(g, b, 'FL', 1)}, ${this._getNumArg(g, b, 'FL_DIR', -1)}, ${this._getNumArg(g, b, 'FR', 2)}, ${this._getNumArg(g, b, 'FR_DIR', 1)}, ${this._getNumArg(g, b, 'RL', 3)}, ${this._getNumArg(g, b, 'RL_DIR', -1)}, ${this._getNumArg(g, b, 'RR', 4)}, ${this._getNumArg(g, b, 'RR_DIR', 1)}, ${this._getNumArg(g, b, 'WHEEL_CM', 6.0)}, ${this._getNumArg(g, b, 'AXLE_CM', 16.0)}, ${this._getNumArg(g, b, 'COMP', 0)}, ${this._getNumArg(g, b, 'TURN_GAIN', 1.0)})`);
    regCmd('sbCarReset', ['sb_reset'], (g, b) => `_kb_sb_car.sb_reset(${this._getStrArg(g, b, 'ACTION', 'both')})`);
    regCmd('sbCarSetPid', ['sb_set_pid'], (g, b) => `_kb_sb_car.sb_set_pid(${this._getNumArg(g, b, 'KP_YAW', 6.0)}, ${this._getNumArg(g, b, 'KI_YAW', 0.08)}, ${this._getNumArg(g, b, 'KD_YAW', 1.5)}, ${this._getNumArg(g, b, 'KP_ENC', 2.2)}, ${this._getNumArg(g, b, 'TURN_GAIN', 1.0)})`);

    regCmd('sbCarMove', ['sb_move'], (g, b) => `_kb_sb_car.sb_move(${this._getStrArg(g, b, 'YAW_MODE', 'abs')}, ${this._getNumArg(g, b, 'YAW', 0)}, ${this._getNumArg(g, b, 'DIR', 0)}, ${this._getNumArg(g, b, 'VAL', 20)}, ${this._getStrArg(g, b, 'UNIT', 'cm')}, ${this._getNumArg(g, b, 'RPM', 240)})`);
    regCmd('sbCarStep', ['sb_step'], (g, b) => `_kb_sb_car.sb_step(${this._getNumArg(g, b, 'YAW', 0)}, ${this._getNumArg(g, b, 'DIR', 0)}, ${this._getNumArg(g, b, 'RPM', 240)})`);
    regCmd('sbCarTurn', ['sb_turn'], (g, b) => `_kb_sb_car.sb_turn(${this._getStrArg(g, b, 'MODE', 'abs')}, ${this._getNumArg(g, b, 'DEG', 90)}, ${this._getNumArg(g, b, 'RPM', 200)})`);
    regCmd('sbCarStop', ['sb_stop'], () => `_kb_sb_car.sb_stop()`);

    regRep('sbCarGetMetric', ['sb_get_metric'], (g, b) => `_kb_sb_car.sb_get_metric(${this._getStrArg(g, b, 'METRIC', 'fused_yaw')})`);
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
        const check = await board.repl.execLine(`print('$tmp=', getattr(globals().get('_kb_sb_car'), '_v', 0)==${MPY_VER})\r\n`, 2000);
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
      console.warn('[futureSugarBoxCar REPL]', e);
    }
  }

  getInfo() {
    return {
      id: EXT_ID,
      name: '方糖盒航向車控',
      masterExt: 'futureboard@kext',
      color1: '#0F9D8A',
      color2: '#0B7A6B',
      color3: '#085E52',
      menuIconURI,
      blockIconURI: menuIconURI,
      blocks: [
        { func: 'noop', blockType: 'divlabel', text: '1. 底盤初始化 (支援雙輪差速 / 四輪麥輪，電機 ID 1~8)' },
        {
          opcode: 'sbCarInit',
          blockType: 'command',
          text: '初始化 雙輪差速車 左輪ID[L_PORT]([L_DIR]) 右輪ID[R_PORT]([R_DIR]) 輪徑[WHEEL_CM]cm 輪距[AXLE_CM]cm 轉向係數[TURN_GAIN] 感應[COMP]',
          arguments: {
            L_PORT: { type: 'string', menu: 'SB_EM_PORT', defaultValue: '1' },
            L_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '-1' },
            R_PORT: { type: 'string', menu: 'SB_EM_PORT', defaultValue: '2' },
            R_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '1' },
            WHEEL_CM: { type: 'number', defaultValue: 6.6 },
            AXLE_CM: { type: 'number', defaultValue: 14.2 },
            TURN_GAIN: { type: 'number', defaultValue: 1.0 },
            COMP: { type: 'string', menu: 'SB_COMP_MODE', defaultValue: '0' }
          }
        },
        {
          opcode: 'sbMecanumInit',
          blockType: 'command',
          text: '初始化 四輪麥輪車 左前ID[FL]([FL_DIR]) 右前ID[FR]([FR_DIR]) 左後ID[RL]([RL_DIR]) 右後ID[RR]([RR_DIR]) 輪徑[WHEEL_CM]cm 輪距[AXLE_CM]cm 轉向係數[TURN_GAIN] 感應[COMP]',
          arguments: {
            FL: { type: 'string', menu: 'SB_EM_PORT', defaultValue: '1' },
            FL_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '-1' },
            FR: { type: 'string', menu: 'SB_EM_PORT', defaultValue: '2' },
            FR_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '1' },
            RL: { type: 'string', menu: 'SB_EM_PORT', defaultValue: '3' },
            RL_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '-1' },
            RR: { type: 'string', menu: 'SB_EM_PORT', defaultValue: '4' },
            RR_DIR: { type: 'string', menu: 'DIR_SIGN', defaultValue: '1' },
            WHEEL_CM: { type: 'number', defaultValue: 6.0 },
            AXLE_CM: { type: 'number', defaultValue: 16.0 },
            TURN_GAIN: { type: 'number', defaultValue: 1.0 },
            COMP: { type: 'string', menu: 'SB_COMP_MODE', defaultValue: '0' }
          }
        },
        {
          opcode: 'sbCarReset',
          blockType: 'command',
          text: '重置小車基準 [ACTION]',
          arguments: {
            ACTION: { type: 'string', menu: 'SB_RESET', defaultValue: 'both' }
          }
        },
        {
          opcode: 'sbCarSetPid',
          blockType: 'command',
          text: '設定控制參數 航向Kp[KP_YAW] Ki[KI_YAW] Kd[KD_YAW] 編碼同步Kp[KP_ENC] 轉向係數[TURN_GAIN]',
          arguments: {
            KP_YAW: { type: 'number', defaultValue: 6.0 },
            KI_YAW: { type: 'number', defaultValue: 0.08 },
            KD_YAW: { type: 'number', defaultValue: 1.5 },
            KP_ENC: { type: 'number', defaultValue: 2.2 },
            TURN_GAIN: { type: 'number', defaultValue: 1.0 }
          },
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '2. 航向鎖定移動、麥輪全向平移與精準轉向' },
        {
          opcode: 'sbCarMove',
          blockType: 'command',
          text: '鎖定[YAW_MODE][YAW]° [DIR] [VAL][UNIT] 速度[RPM]度/秒',
          arguments: {
            YAW_MODE: { type: 'string', menu: 'SB_YAW_MODE', defaultValue: 'abs' },
            YAW: { type: 'number', defaultValue: 0 },
            DIR: { type: 'string', menu: 'SB_MOVE_DIR', defaultValue: '0' },
            VAL: { type: 'number', defaultValue: 20 },
            UNIT: { type: 'string', menu: 'SB_MOVE_UNIT', defaultValue: 'cm' },
            RPM: { type: 'number', defaultValue: 240 }
          }
        },
        {
          opcode: 'sbCarStep',
          blockType: 'command',
          text: '持續鎖定絕對航向[YAW]° [DIR] (放入重複迴圈) 速度[RPM]度/秒',
          arguments: {
            YAW: { type: 'number', defaultValue: 0 },
            DIR: { type: 'string', menu: 'SB_MOVE_DIR', defaultValue: '0' },
            RPM: { type: 'number', defaultValue: 240 }
          }
        },
        {
          opcode: 'sbCarTurn',
          blockType: 'command',
          text: '精準原地轉向 [MODE] [DEG]° 最大速度[RPM]度/秒',
          arguments: {
            MODE: { type: 'string', menu: 'SB_TURN_MODE', defaultValue: 'abs' },
            DEG: { type: 'number', defaultValue: 90 },
            RPM: { type: 'number', defaultValue: 200 }
          }
        },
        {
          opcode: 'sbCarStop',
          blockType: 'command',
          text: '停止全部編碼馬達',
          sepafter: 36
        },
        { func: 'noop', blockType: 'divlabel', text: '3. 航向與里程回授' },
        {
          opcode: 'sbCarGetMetric',
          blockType: 'reporter',
          text: '取得小車數值 [METRIC]',
          arguments: {
            METRIC: { type: 'string', menu: 'SB_METRIC', defaultValue: 'fused_yaw' }
          }
        }
      ],
      menus: {
        DIR_SIGN: {
          acceptReporters: false,
          items: [
            { text: '逆時針 (-1)', value: '-1' },
            { text: '順時針 (+1)', value: '1' }
          ]
        },
        SB_EM_PORT: {
          acceptReporters: false,
          items: ['1', '2', '3', '4', '5', '6', '7', '8']
        },
        SB_COMP_MODE: {
          acceptReporters: false,
          items: [
            { text: '零飄移編碼器差速 (推薦)', value: '0' },
            { text: '羅盤+編碼器融合', value: '1' }
          ]
        },
        SB_RESET: {
          acceptReporters: false,
          items: [
            { text: '同時重置航向角(0°)與距離(0cm)', value: 'both' },
            { text: '僅重置航向角基準為 0°', value: 'heading' },
            { text: '僅重置行駛距離為 0 cm', value: 'encoders' }
          ]
        },
        SB_YAW_MODE: {
          acceptReporters: false,
          items: [
            { text: '絕對航向', value: 'abs' },
            { text: '相對航向 (目前+)', value: 'rel' }
          ]
        },
        SB_MOVE_DIR: {
          acceptReporters: false,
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
        SB_MOVE_UNIT: {
          acceptReporters: false,
          items: [
            { text: 'cm (距離)', value: 'cm' },
            { text: '秒 (時間)', value: 'sec' }
          ]
        },
        SB_TURN_MODE: {
          acceptReporters: false,
          items: [
            { text: '相對右轉 (順時針)', value: 'right' },
            { text: '相對左轉 (逆時針)', value: 'left' },
            { text: '絕對航向角 (最短路徑)', value: 'abs' },
            { text: '相對旋轉 (+右 / -左)', value: 'rel' }
          ]
        },
        SB_METRIC: {
          acceptReporters: false,
          items: [
            { text: '融合航向角 Yaw (°)', value: 'fused_yaw' },
            { text: '編碼器差速航向角 (°)', value: 'enc_yaw' },
            { text: '電子羅盤相對航向角 (°)', value: 'comp_yaw' },
            { text: '已行駛距離 (cm)', value: 'dist_cm' },
            { text: '麥輪橫向平移距離 X (cm)', value: 'strafe_cm' }
          ]
        }
      }
    };
  }

  sbCarInit(args) {
    return this._execRepl(
      `_kb_sb_car.sb_init(${Number((args && args.L_PORT) || 1)}, ${Number((args && args.L_DIR) || -1)}, ${Number((args && args.R_PORT) || 2)}, ${Number((args && args.R_DIR) || 1)}, ${Number((args && args.WHEEL_CM) || 6.6)}, ${Number((args && args.AXLE_CM) || 14.2)}, ${Number((args && args.COMP) ?? 0)}, ${Number((args && args.TURN_GAIN) || 1.0)})`,
      false, 4000
    );
  }
  sbMecanumInit(args) {
    return this._execRepl(
      `_kb_sb_car.sb_mec_init(${Number((args && args.FL) || 1)}, ${Number((args && args.FL_DIR) || -1)}, ${Number((args && args.FR) || 2)}, ${Number((args && args.FR_DIR) || 1)}, ${Number((args && args.RL) || 3)}, ${Number((args && args.RL_DIR) || -1)}, ${Number((args && args.RR) || 4)}, ${Number((args && args.RR_DIR) || 1)}, ${Number((args && args.WHEEL_CM) || 6.0)}, ${Number((args && args.AXLE_CM) || 16.0)}, ${Number((args && args.COMP) ?? 0)}, ${Number((args && args.TURN_GAIN) || 1.0)})`,
      false, 4500
    );
  }
  sbCarReset(args) { return this._execRepl(`_kb_sb_car.sb_reset(${this._pyQuote((args && args.ACTION) || 'both')})`); }
  sbCarSetPid(args) {
    return this._execRepl(
      `_kb_sb_car.sb_set_pid(${Number((args && args.KP_YAW) || 6.0)}, ${Number((args && args.KI_YAW) || 0.08)}, ${Number((args && args.KD_YAW) || 1.5)}, ${Number((args && args.KP_ENC) || 2.2)}, ${Number((args && args.TURN_GAIN) || 1.0)})`
    );
  }
  sbCarMove(args) {
    const val = (args && args.VAL !== undefined && args.VAL !== '') ? Number(args.VAL) : 20;
    const unit = String((args && args.UNIT) || 'cm');
    const rawRpm = (args && args.RPM !== undefined && args.RPM !== '') ? Number(args.RPM) : 240;
    if (rawRpm === 0 || val === 0) return this._execRepl('_kb_sb_car.sb_stop()');
    const dps = Math.max(20, Math.abs(rawRpm));
    const estMs = unit === 'sec'
      ? Math.ceil(Math.abs(val) * 1000) + 3000
      : Math.ceil((Math.abs(val) / ((dps / 360) * 18.8)) * 1000) + 3500;
    return this._execRepl(
      `_kb_sb_car.sb_move(${this._pyQuote((args && args.YAW_MODE) || 'abs')}, ${Number((args && args.YAW) || 0)}, ${Number((args && args.DIR) || 0)}, ${val}, ${this._pyQuote(unit)}, ${dps})`,
      false, estMs
    );
  }
  sbCarStep(args) {
    const rpm = (args && args.RPM !== undefined && args.RPM !== '') ? Number(args.RPM) : 240;
    if (rpm === 0) return this._execRepl('_kb_sb_car.sb_stop()');
    return this._execRepl(`_kb_sb_car.sb_step(${Number((args && args.YAW) || 0)}, ${Number((args && args.DIR) || 0)}, ${rpm})`);
  }
  sbCarTurn(args) {
    return this._execRepl(
      `_kb_sb_car.sb_turn(${this._pyQuote((args && args.MODE) || 'abs')}, ${Number((args && args.DEG) || 90)}, ${Number((args && args.RPM) || 200)})`,
      false, 6500
    );
  }
  sbCarStop() { return this._execRepl('_kb_sb_car.sb_stop()'); }
  sbCarGetMetric(args) { return this._execRepl(`_kb_sb_car.sb_get_metric(${this._pyQuote((args && args.METRIC) || 'fused_yaw')})`, true); }
}

module.exports = FutureSugarBoxCarExtension;
