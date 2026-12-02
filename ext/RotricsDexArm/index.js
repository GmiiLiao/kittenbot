/* Rotrics DexArm Extension v2.0.0 — Updated for KittenBlock 1.89+ (WebSerial & Desktop) */
const EXT_ID = 'RotricsDexArm';

const ArgumentType = {
    STRING: 'string',
    NUMBER: 'number',
    BOOLEAN: 'Boolean'
};

const BlockType = {
    COMMAND: 'command',
    REPORTER: 'reporter',
    BOOLEAN: 'Boolean',
    DIVLABEL: 'divlabel'
};

const menuIconURI =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAAAsSAAALEgHS3X78AAABe0lEQVRIicWXv0oDQRCHvw0qRkRRLAQR8wBiHsAigrVg5ytIwMZCRKxsLaxELOxs7W0sxCZg6ROIhQgi/gdRHFnY07tjMTvL5W5hCMxt5uO3zM391ogIlSwLTgKYBg6AG/uooHgDzoDlDCsFXQQeCwT64gio/YKBBvDcY2gS22nwYUlQG+/AYAK+LRFso1lzDT1ZcmOP1gI29WKZqsBUBu5zv9cF1RsDRoLBItIogmqM6QdOgKVuews9ahH5BC5C9hYKNsbUgXbpYGDDjd/uy00u7eRZT39pXI0ZNw5D/t+KUfwFnHryu0A9uEqE4j2P2gVljZYWfGfnbA5qX8krLVh71Fsi8pTLrQKzyjqqo75M3ENK7QTwENGcKsVrIvKdy+24MalfgYo7noYaAj4ijUCw4ntPbhgYiFJr4YHW5wUY96juRCpuaszevgc8HwHNmL0Qe2sn1pwHfqwE/9lbhaE/94CngNdAaNbQK68wKx745j/7vVeYai5twA/KqEbNDX9PtAAAAABJRU5ErkJggg==';
const blockIconURI = menuIconURI;

// Inlined G-code command generator (fixes legacy `id === module` bug)
const armCmdGen = {
    goHome: () => 'M1112',
    getPos: () => 'M114',
    waitFinish: () => 'M400',
    quickStop: () => 'M410',
    emergencyStop: () => 'M112',
    setPower: (enable) => (enable ? 'M80' : 'M81'),
    restart: () => 'M999',
    reboot: () => 'M2007',
    firmwareVersion: () => 'M2010',
    hardwareVersion: () => 'M2011',

    // work coordinate system
    setWorkorigin: () => 'G92 E0 X0 Y0 Z0',
    resetWorkorigin: () => 'G92.1',

    // movement
    setMovementSpeed: (feedrate) => `G0 F${feedrate}`,
    absoluteMovementMode: () => 'G90',
    relativeMovementMode: () => 'G91',
    move: (isLinear, values) => {
        const cmd = isLinear ? 'G1' : 'G0';
        let params = '';
        Object.keys(values).forEach((key) => {
            if (values[key] !== undefined && !Number.isNaN(values[key])) {
                params += ` ${key.toUpperCase()}${values[key]}`;
            }
        });
        return `${cmd}${params}`;
    },
    arcMove: (isClockwise, toPos, r, centerXOffset = 0, centerYOffset = 0) => {
        const cmd = isClockwise ? 'G2' : 'G3';
        let params = '';
        Object.keys(toPos).forEach((key) => {
            params += ` ${key.toUpperCase()}${toPos[key]}`;
        });
        if (Number(r) > 0) {
            params += ` R${r}`;
        } else {
            params += ` I${centerXOffset} J${centerYOffset}`;
        }
        return `${cmd}${params}`;
    },

    // laser
    laserOn: (dutycycle) => `M3 S${Math.round(Math.max(0, Math.min(255, Number(dutycycle) || 0)))}`,
    laserOff: () => 'M5',

    // pump
    pump: (state) => {
        const state2Cmd = {
            in: 'M1000',
            out: 'M1001',
            release: 'M1002',
            stop: 'M1003'
        };
        return state2Cmd[state] || 'M1003';
    },

    // rotary
    rotaryInit: () => 'M2100',
    rotaryVersion: () => 'M2103',
    rotaryGetPos: () => 'M2101',
    rotaryRelativeRotating: (angle) => `M2101 R${angle}`,
    rotaryAbsoluteRotating: (angle) => `M2101 P${angle}`,
    rotaryContinuousRotating: (speed) => `M2101 S${speed}`,

    // teaching and playback
    setStepper: (enable) => (enable ? 'M17' : 'M18'),
    getEncoderPos: () => 'M893',
    moveToEncoderPos: (x, y, z) => `M894 X${x} Y${y} Z${z}`,

    // command queue
    pauseMS: (ms) => `G4 P${ms}`,

    // setting
    setFrontEndModule: (module) => {
        const key = String(module || 'PEN').toUpperCase();
        const module2ID = {
            PEN: 'P0',
            LASER: 'P1',
            PUMP: 'P2',
            '3D': 'P3',
            ROTARY: 'P6'
        };
        const id = module2ID[key] !== undefined ? module2ID[key] : key;
        return `M888 ${id}`;
    },
    getFrontEndModule: () => 'M888',
    setAcceleration: (acceleration) => `M204 S${acceleration}`,
    getAcceleration: () => 'M204'
};

// Inlined zh-tw / en translations
const ZH_TW = {
    connection: '連線控制 (WebSerial / USB)',
    connect_webserial: '連接 DexArm (USB WebSerial 115200)',
    disconnect_webserial: '斷開 DexArm 連接',
    is_connected: 'DexArm 已連接?',
    firmware_version: '韌體版本',
    hardware_version: '硬體版本',
    go_home: '移動至原點',
    get_axis_pos: '[AXIS] 位置',
    work_coordinate_system: '工作座標系統',
    set_workorigin: '設定工作原點',
    reset_workorigin: '重設工作原點',
    movement: '移動',
    set_movement_speed: '設定移動速率 [F] 毫米/分鐘',
    move_to: '[MODE] 移動至 x [X] y [Y] z [Z]',
    move_axis_to: '[MODE] 移動 [AXIS] 至 [VALUE]',
    move: '[MODE] 移動 x △ [X] y △ [Y] z △ [Z]',
    move_axis: '[MODE] 移動 [AXIS] △ [VALUE]',
    arc_move_r: '[MODE] 弧形移動至 x [X] y [Y] 弧形半徑 [R]',
    arc_move_center: '[MODE] 弧形移動至 x [X] y [Y] 弧形中心相對偏移 x [I] y [J]',
    arc_move_z_r: '[MODE] 弧形移動至 x [X] y [Y] z [Z] 弧形半徑 [R]',
    arc_move_z_center: '[MODE] 弧形移動至 x [X] y [Y] z [Z] 弧形中心相對偏移 x [I] y [J]',
    laser: '雷射',
    laser_on: '雷射開啟 佔空比 [DUTYCYCLE] %',
    laser_off: '雷射關閉',
    pump: '氣泵',
    set_pump: '氣泵 [STATE]',
    soft_gripper: '柔性爪',
    set_soft_gripper: '柔性爪 [STATE]',
    rotary: '旋轉模組',
    rotary_init: '初始化旋轉模組',
    rotary_version: '旋轉模組韌體版本',
    rotary_pos: '旋轉模組位置',
    rotary_rotate: '旋轉模組 [MODE] 旋轉 [ANGLE] 度',
    rotary_continuously_rotate: '旋轉模組以 [SPEED] 速度持續旋轉',
    rotary_stop_rotating: '旋轉模組停止旋轉',
    teaching_playback: '教學與回放',
    set_stepper: '設定步進馬達 [STATE]',
    get_axis_encoder_pos: '[AXIS] 磁性編碼器位置',
    move_to_encoder_pos: '移動至磁性編碼器 x [X] y [Y] z [Z]',
    cmd_queue: '指令隊列',
    pause_ms: '等待 [MS] 毫秒',
    wait_finish: '等待完成',
    quick_stop: '快速停止',
    emergency_stop: '緊急停止',
    setting: '設定',
    set_frontend_module: '設定前端模組 [MODULE]',
    get_frontend_module: '前端模組',
    set_acceleration: '設定加速度 [A]',
    get_acceleration: '加速度',
    set_jump_height: '設定門型移動高度 [H]',
    get_jump_height: '門型移動高度',
    moveModes: { fast: '快速', linear: '線性', jump: '門型', 'jump linear': '門型 線性' },
    arcDirections: { clockwise: '順時針', 'counter-clockwise': '逆時針' },
    stepperStates: { enable: '啟動', disable: '關閉' },
    pumpStates: { in: '吸入', out: '抽出', release: '釋放', stop: '關閉' },
    softGripperStates: { pick: '抓取', open: '打開', nature: '放鬆', stop: '關閉' },
    rotaryRotateMode: { relative: '相對位置', absolute: '絕對位置' },
    frontendModules: { pen: '筆', laser: '雷射', pump: '氣泵', '3d': '3D列印', rotary: '旋轉模組' }
};

function isZhLocale() {
    try {
        const lang =
            (typeof navigator !== 'undefined' && (navigator.language || navigator.userLanguage)) || 'zh-TW';
        return /^zh/i.test(String(lang));
    } catch (e) {
        return true;
    }
}

function tr(key, enDefault) {
    if (isZhLocale() && ZH_TW[key] && typeof ZH_TW[key] === 'string') {
        return ZH_TW[key];
    }
    return enDefault;
}

function menuItems(menuKey, values) {
    const map = isZhLocale() && ZH_TW[menuKey] ? ZH_TW[menuKey] : null;
    return values.map((v) => ({
        text: (map && map[v]) || v,
        value: v
    }));
}

class RotricsDexArmExtension {
    constructor(runtime) {
        this.runtime = runtime;
        this.EXTENSION_ID = EXT_ID;
        this.comm = (runtime && runtime.ioDevices && runtime.ioDevices.comm) || null;
        if (runtime && typeof runtime.registerPeripheralExtension === 'function') {
            try {
                runtime.registerPeripheralExtension(EXT_ID, this);
            } catch (e) {
                console.warn('[RotricsDexArm] registerPeripheralExtension skipped:', e);
            }
        }

        // Legacy desktop session
        this.session = null;
        // Web Serial API session (kblock.kittenbot.cc)
        this._webPort = null;
        this._webWriter = null;
        this._webReader = null;
        this._webReading = false;

        this.onmessage = this.onmessage.bind(this);
        this.onclose = this.onclose.bind(this);

        this.decoder = new TextDecoder();
        this.encoder = new TextEncoder();
        this.lineBuffer = '';
        this.resBuffer = [];
        this.reporter = null;
        this._reporterTimer = null;
        this._cmdQueue = Promise.resolve();

        this.jumpHeight = 20;
    }

    noop() {}

    _emitPeripheral(eventName, payload) {
        if (!this.runtime || !this.runtime.constructor || !this.runtime.emit) return;
        const ev = this.runtime.constructor[eventName];
        if (ev) this.runtime.emit(ev, payload);
    }

    async write(data) {
        const str = typeof data === 'string' ? data : this.decoder.decode(data);
        if (this._webWriter) {
            try {
                await this._webWriter.write(this.encoder.encode(str));
            } catch (e) {
                console.warn('[RotricsDexArm] WebSerial write error:', e);
            }
            return;
        }
        if (this.session && typeof this.session.write === 'function') {
            this.session.write(str);
        }
    }

    report(data, timeoutMs = 15000) {
        if (!this.isConnected()) {
            return Promise.resolve([]);
        }
        const task = () =>
            new Promise((resolve) => {
                this.resBuffer = [];
                this.reporter = (lines) => {
                    if (this._reporterTimer) {
                        clearTimeout(this._reporterTimer);
                        this._reporterTimer = null;
                    }
                    this.reporter = null;
                    resolve(lines);
                };
                this._reporterTimer = setTimeout(() => {
                    if (this.reporter) {
                        const partial = this.resBuffer.slice();
                        this.resBuffer = [];
                        this.reporter = null;
                        this._reporterTimer = null;
                        resolve(partial);
                    }
                }, timeoutMs);
                this.write(data);
            });

        this._cmdQueue = this._cmdQueue.then(task, task);
        return this._cmdQueue;
    }

    onmessage(data) {
        const datastr = typeof data === 'string' ? data : this.decoder.decode(data, { stream: true });
        this.lineBuffer += datastr;
        if (this.lineBuffer.indexOf('\n') !== -1) {
            const lines = this.lineBuffer.split(/\r?\n/);
            this.lineBuffer = lines.pop();
            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line || line === 'wait') continue;
                if (this.reporter) {
                    this.resBuffer.push(line);
                    if (line === 'ok' || line.startsWith('ok ')) {
                        const out = this.resBuffer.slice();
                        this.resBuffer = [];
                        const cb = this.reporter;
                        this.reporter = null;
                        cb(out);
                    }
                }
            }
        }
    }

    onclose(error) {
        console.warn('[RotricsDexArm] serial closed:', error);
        this.session = null;
        this._webPort = null;
        this._webWriter = null;
        this._webReader = null;
        this._webReading = false;
        if (this.reporter) {
            const cb = this.reporter;
            this.reporter = null;
            cb([]);
        }
        this._emitPeripheral('PERIPHERAL_ERROR');
    }

    // Dual-mode scan: desktop comm OR Web Serial prompt
    scan() {
        if (this.comm && typeof this.comm.getDeviceList === 'function') {
            this.comm.getDeviceList().then((result) => {
                this._emitPeripheral('PERIPHERAL_LIST_UPDATE', result);
            });
            return;
        }
        if (typeof navigator !== 'undefined' && navigator.serial) {
            this.connect_webserial();
        }
    }

    connect(id) {
        if (!this.comm || typeof this.comm.connect !== 'function') {
            return this.connect_webserial();
        }
        return this.comm
            .connect(id)
            .then((sess) => {
                this.session = sess;
                this.session.onmessage = this.onmessage;
                this.session.onclose = this.onclose;
                this._emitPeripheral('PERIPHERAL_CONNECTED');
                if (typeof window !== 'undefined' && window.kblock) {
                    window.kblock.tx = 'hex';
                    window.kblock.rx = 'hex';
                }
            })
            .catch((err) => {
                console.warn('[RotricsDexArm] connect peripheral fail:', err);
            });
    }

    async connect_webserial() {
        if (typeof navigator === 'undefined' || !navigator.serial) {
            console.warn('[RotricsDexArm] Web Serial API not supported in this browser (use Chrome/Edge).');
            return;
        }
        try {
            await this.disconnect();
            const port = await navigator.serial.requestPort();
            await port.open({ baudRate: 115200 });
            this._webPort = port;
            this._webWriter = port.writable.getWriter();
            this._webReader = port.readable.getReader();
            this._webReading = true;
            this._emitPeripheral('PERIPHERAL_CONNECTED');
            this._startWebReadLoop();
        } catch (err) {
            console.warn('[RotricsDexArm] WebSerial connect cancelled/failed:', err);
        }
    }

    async _startWebReadLoop() {
        try {
            while (this._webReading && this._webReader) {
                const { value, done } = await this._webReader.read();
                if (done) break;
                if (value) this.onmessage(value);
            }
        } catch (err) {
            if (this._webReading) {
                this.onclose(err);
            }
        }
    }

    async disconnect() {
        this._webReading = false;
        try {
            if (this._webReader) {
                await this._webReader.cancel();
                this._webReader.releaseLock();
            }
        } catch (e) {}
        try {
            if (this._webWriter) {
                this._webWriter.releaseLock();
            }
        } catch (e) {}
        try {
            if (this._webPort) {
                await this._webPort.close();
            }
        } catch (e) {}
        this._webReader = null;
        this._webWriter = null;
        this._webPort = null;

        if (this.session && typeof this.session.close === 'function') {
            try {
                this.session.close();
            } catch (e) {}
        }
        this.session = null;
    }

    disconnect_webserial() {
        return this.disconnect();
    }

    isConnected() {
        return Boolean(this.session || (this._webPort && this._webWriter));
    }

    is_connected() {
        return this.isConnected();
    }

    doCmd(cmd) {
        return this.report(`${cmd}\r\n`);
    }

    _matchNum(str, regex, defVal = 0) {
        const m = String(str || '').match(regex);
        return m ? parseFloat(m[1]) : defVal;
    }

    _matchStr(str, regex, defVal = '') {
        const m = String(str || '').match(regex);
        return m ? m[1] : defVal;
    }

    getPosition() {
        return this.doCmd(armCmdGen.getPos()).then((res) => {
            const str = (res || []).join(' ');
            return {
                x: this._matchNum(str, /X:([-+]?\d*\.\d+|\d+)/),
                y: this._matchNum(str, /Y:([-+]?\d*\.\d+|\d+)/),
                z: this._matchNum(str, /Z:([-+]?\d*\.\d+|\d+)/),
                e: this._matchNum(str, /E:([-+]?\d*\.\d+|\d+)/),
                a: this._matchNum(str, /Theta A:([-+]?\d*\.\d+|\d+)/),
                b: this._matchNum(str, /Theta B:([-+]?\d*\.\d+|\d+)/),
                c: this._matchNum(str, /Theta C:([-+]?\d*\.\d+|\d+)/)
            };
        });
    }

    getEncoderPosition() {
        return this.doCmd(armCmdGen.getEncoderPos()).then((res) => {
            const str = (res || []).join(' ');
            return {
                m: this._matchNum(str, /M([-+]?\d*\.\d+|\d+)/),
                x: this._matchNum(str, /X([-+]?\d*\.\d+|\d+)/),
                y: this._matchNum(str, /Y([-+]?\d*\.\d+|\d+)/),
                z: this._matchNum(str, /Z([-+]?\d*\.\d+|\d+)/)
            };
        });
    }

    getAcceleration() {
        return this.doCmd(armCmdGen.getAcceleration()).then((res) => {
            const str = (res || []).join(' ');
            return {
                printing: this._matchNum(str, /P([-+]?\d*\.\d+|\d+)/),
                retract: this._matchNum(str, /R([-+]?\d*\.\d+|\d+)/),
                travel: this._matchNum(str, /T([-+]?\d*\.\d+|\d+)/)
            };
        });
    }

    getInfo() {
        return {
            id: EXT_ID,
            name: 'DexArm',
            color1: '#6A7782',
            color2: '#424A51',
            color3: '#32383D',
            menuIconURI,
            blockIconURI,
            showStatusButton: true,
            blocks: [
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('connection', 'Connection (WebSerial / USB)'),
                    func: 'noop'
                },
                {
                    opcode: 'connect_webserial',
                    blockType: BlockType.COMMAND,
                    text: tr('connect_webserial', 'connect DexArm (USB WebSerial 115200)'),
                    func: 'connect_webserial'
                },
                {
                    opcode: 'disconnect_webserial',
                    blockType: BlockType.COMMAND,
                    text: tr('disconnect_webserial', 'disconnect DexArm'),
                    func: 'disconnect_webserial'
                },
                {
                    opcode: 'is_connected',
                    blockType: BlockType.BOOLEAN,
                    text: tr('is_connected', 'DexArm connected?'),
                    func: 'is_connected'
                },
                {
                    opcode: 'firmware_version',
                    blockType: BlockType.REPORTER,
                    text: tr('firmware_version', 'firmware version'),
                    func: 'firmware_version'
                },
                {
                    opcode: 'hardware_version',
                    blockType: BlockType.REPORTER,
                    text: tr('hardware_version', 'hardware version'),
                    func: 'hardware_version'
                },
                {
                    opcode: 'go_home',
                    blockType: BlockType.COMMAND,
                    text: tr('go_home', 'go home'),
                    func: 'go_home'
                },
                {
                    opcode: 'get_axis_pos',
                    blockType: BlockType.REPORTER,
                    text: tr('get_axis_pos', '[AXIS] position'),
                    arguments: {
                        AXIS: { type: ArgumentType.STRING, menu: 'axises', defaultValue: 'x' }
                    },
                    func: 'get_axis_pos'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('work_coordinate_system', 'Work Coordinate System'),
                    func: 'noop'
                },
                {
                    opcode: 'set_workorigin',
                    blockType: BlockType.COMMAND,
                    text: tr('set_workorigin', 'set work origin'),
                    func: 'set_workorigin'
                },
                {
                    opcode: 'reset_workorigin',
                    blockType: BlockType.COMMAND,
                    text: tr('reset_workorigin', 'reset work origin'),
                    func: 'reset_workorigin'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('movement', 'Movement'),
                    func: 'noop'
                },
                {
                    opcode: 'set_movement_speed',
                    blockType: BlockType.COMMAND,
                    text: tr('set_movement_speed', 'set movement feedrate to [F] mm/min'),
                    arguments: {
                        F: { type: ArgumentType.NUMBER, defaultValue: 2000 }
                    },
                    func: 'set_movement_speed'
                },
                {
                    opcode: 'move_to',
                    blockType: BlockType.COMMAND,
                    text: tr('move_to', '[MODE] move to x [X] y [Y] z [Z]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'moveModes', defaultValue: 'fast' },
                        X: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 300 },
                        Z: { type: ArgumentType.NUMBER, defaultValue: 0 }
                    },
                    func: 'move_to'
                },
                {
                    opcode: 'move_axis_to',
                    blockType: BlockType.COMMAND,
                    text: tr('move_axis_to', '[MODE] move [AXIS] to [VALUE]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'moveModes', defaultValue: 'fast' },
                        AXIS: { type: ArgumentType.STRING, menu: 'axises', defaultValue: 'x' },
                        VALUE: { type: ArgumentType.NUMBER, defaultValue: 0 }
                    },
                    func: 'move_axis_to'
                },
                {
                    opcode: 'move',
                    blockType: BlockType.COMMAND,
                    text: tr('move', '[MODE] move x △ [X] y △ [Y] z △ [Z]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'moveModes', defaultValue: 'fast' },
                        X: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Z: { type: ArgumentType.NUMBER, defaultValue: 0 }
                    },
                    func: 'move'
                },
                {
                    opcode: 'move_axis',
                    blockType: BlockType.COMMAND,
                    text: tr('move_axis', '[MODE] move [AXIS] △ [VALUE]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'moveModes', defaultValue: 'fast' },
                        AXIS: { type: ArgumentType.STRING, menu: 'axises', defaultValue: 'x' },
                        VALUE: { type: ArgumentType.NUMBER, defaultValue: 0 }
                    },
                    func: 'move_axis'
                },
                {
                    opcode: 'arc_move_r',
                    blockType: BlockType.COMMAND,
                    text: tr('arc_move_r', '[MODE] arc move to x [X] y [Y] with radius [R]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'arcDirections', defaultValue: 'clockwise' },
                        X: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        R: { type: ArgumentType.NUMBER, defaultValue: 50 }
                    },
                    func: 'arc_move_r'
                },
                {
                    opcode: 'arc_move_center',
                    blockType: BlockType.COMMAND,
                    text: tr('arc_move_center', '[MODE] arc move to x [X] y [Y] offset x [I] y [J]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'arcDirections', defaultValue: 'clockwise' },
                        X: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        I: { type: ArgumentType.NUMBER, defaultValue: 50 },
                        J: { type: ArgumentType.NUMBER, defaultValue: 50 }
                    },
                    func: 'arc_move_center'
                },
                {
                    opcode: 'arc_move_z_r',
                    blockType: BlockType.COMMAND,
                    text: tr('arc_move_z_r', '[MODE] arc move to x [X] y [Y] z [Z] with radius [R]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'arcDirections', defaultValue: 'clockwise' },
                        X: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Z: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        R: { type: ArgumentType.NUMBER, defaultValue: 50 }
                    },
                    func: 'arc_move_z_r'
                },
                {
                    opcode: 'arc_move_z_center',
                    blockType: BlockType.COMMAND,
                    text: tr('arc_move_z_center', '[MODE] arc move to x [X] y [Y] z [Z] offset x [I] y [J]'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'arcDirections', defaultValue: 'clockwise' },
                        X: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        Z: { type: ArgumentType.NUMBER, defaultValue: 0 },
                        I: { type: ArgumentType.NUMBER, defaultValue: 50 },
                        J: { type: ArgumentType.NUMBER, defaultValue: 50 }
                    },
                    func: 'arc_move_z_center'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('laser', 'Laser'),
                    func: 'noop'
                },
                {
                    opcode: 'laser_on',
                    blockType: BlockType.COMMAND,
                    text: tr('laser_on', 'laser on duty cycle [DUTYCYCLE] %'),
                    arguments: {
                        DUTYCYCLE: { type: ArgumentType.NUMBER, defaultValue: 30 }
                    },
                    func: 'laser_on'
                },
                {
                    opcode: 'laser_off',
                    blockType: BlockType.COMMAND,
                    text: tr('laser_off', 'laser off'),
                    func: 'laser_off'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('pump', 'Pump'),
                    func: 'noop'
                },
                {
                    opcode: 'set_pump',
                    blockType: BlockType.COMMAND,
                    text: tr('set_pump', 'pump [STATE]'),
                    arguments: {
                        STATE: { type: ArgumentType.STRING, menu: 'pumpStates', defaultValue: 'in' }
                    },
                    func: 'set_pump'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('soft_gripper', 'Soft Gripper'),
                    func: 'noop'
                },
                {
                    opcode: 'set_soft_gripper',
                    blockType: BlockType.COMMAND,
                    text: tr('set_soft_gripper', 'soft gripper [STATE]'),
                    arguments: {
                        STATE: { type: ArgumentType.STRING, menu: 'softGripperStates', defaultValue: 'pick' }
                    },
                    func: 'set_soft_gripper'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('rotary', 'Rotary Module'),
                    func: 'noop'
                },
                {
                    opcode: 'rotary_init',
                    blockType: BlockType.COMMAND,
                    text: tr('rotary_init', 'initialize rotary'),
                    func: 'rotary_init'
                },
                {
                    opcode: 'rotary_version',
                    blockType: BlockType.REPORTER,
                    text: tr('rotary_version', 'rotary version'),
                    func: 'rotary_version'
                },
                {
                    opcode: 'rotary_pos',
                    blockType: BlockType.REPORTER,
                    text: tr('rotary_pos', 'rotary position'),
                    func: 'rotary_pos'
                },
                {
                    opcode: 'rotary_rotate',
                    blockType: BlockType.COMMAND,
                    text: tr('rotary_rotate', 'rotary [MODE] rotate [ANGLE] degree(s)'),
                    arguments: {
                        MODE: { type: ArgumentType.STRING, menu: 'rotaryRotateMode', defaultValue: 'relative' },
                        ANGLE: { type: ArgumentType.NUMBER, defaultValue: 90 }
                    },
                    func: 'rotary_rotate'
                },
                {
                    opcode: 'rotary_continuously_rotate',
                    blockType: BlockType.COMMAND,
                    text: tr('rotary_continuously_rotate', 'rotary continuous rotating at speed [SPEED]'),
                    arguments: {
                        SPEED: { type: ArgumentType.NUMBER, defaultValue: 50 }
                    },
                    func: 'rotary_continuously_rotate'
                },
                {
                    opcode: 'rotary_stop_rotating',
                    blockType: BlockType.COMMAND,
                    text: tr('rotary_stop_rotating', 'rotary stop rotating'),
                    func: 'rotary_stop_rotating'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('teaching_playback', 'Teaching and Playback'),
                    func: 'noop'
                },
                {
                    opcode: 'set_stepper',
                    blockType: BlockType.COMMAND,
                    text: tr('set_stepper', 'set stepper motor [STATE]'),
                    arguments: {
                        STATE: { type: ArgumentType.STRING, menu: 'stepperStates', defaultValue: 'enable' }
                    },
                    func: 'set_stepper'
                },
                {
                    opcode: 'get_axis_encoder_pos',
                    blockType: BlockType.REPORTER,
                    text: tr('get_axis_encoder_pos', '[AXIS] magnetic encoder position'),
                    arguments: {
                        AXIS: { type: ArgumentType.STRING, menu: 'axises', defaultValue: 'x' }
                    },
                    func: 'get_axis_encoder_pos'
                },
                {
                    opcode: 'move_to_encoder_pos',
                    blockType: BlockType.COMMAND,
                    text: tr('move_to_encoder_pos', 'move to magnetic encoder x [X] y [Y] z [Z]'),
                    arguments: {
                        X: { type: ArgumentType.NUMBER, defaultValue: 585 },
                        Y: { type: ArgumentType.NUMBER, defaultValue: 609 },
                        Z: { type: ArgumentType.NUMBER, defaultValue: 3163 }
                    },
                    func: 'move_to_encoder_pos'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('cmd_queue', 'Command Queue'),
                    func: 'noop'
                },
                {
                    opcode: 'pause_ms',
                    blockType: BlockType.COMMAND,
                    text: tr('pause_ms', 'pause [MS] ms'),
                    arguments: {
                        MS: { type: ArgumentType.NUMBER, defaultValue: 1000 }
                    },
                    func: 'pause_ms'
                },
                {
                    opcode: 'wait_finish',
                    blockType: BlockType.COMMAND,
                    text: tr('wait_finish', 'wait finish'),
                    func: 'wait_finish'
                },
                {
                    opcode: 'quick_stop',
                    blockType: BlockType.COMMAND,
                    text: tr('quick_stop', 'quick stop'),
                    func: 'quick_stop'
                },
                {
                    opcode: 'emergency_stop',
                    blockType: BlockType.COMMAND,
                    text: tr('emergency_stop', 'emergency stop'),
                    func: 'emergency_stop'
                },
                {
                    blockType: BlockType.DIVLABEL,
                    text: tr('setting', 'Setting'),
                    func: 'noop'
                },
                {
                    opcode: 'set_frontend_module',
                    blockType: BlockType.COMMAND,
                    text: tr('set_frontend_module', 'set front-end module to [MODULE]'),
                    arguments: {
                        MODULE: { type: ArgumentType.STRING, menu: 'frontendModules', defaultValue: 'pen' }
                    },
                    func: 'set_frontend_module'
                },
                {
                    opcode: 'get_frontend_module',
                    blockType: BlockType.REPORTER,
                    text: tr('get_frontend_module', 'front-end module'),
                    func: 'get_frontend_module'
                },
                {
                    opcode: 'set_acceleration',
                    blockType: BlockType.COMMAND,
                    text: tr('set_acceleration', 'set acceleration to [A]'),
                    arguments: {
                        A: { type: ArgumentType.NUMBER, defaultValue: 60 }
                    },
                    func: 'set_acceleration'
                },
                {
                    opcode: 'get_acceleration',
                    blockType: BlockType.REPORTER,
                    text: tr('get_acceleration', 'acceleration'),
                    func: 'get_acceleration'
                },
                {
                    opcode: 'set_jump_height',
                    blockType: BlockType.COMMAND,
                    text: tr('set_jump_height', 'set jump height to [H]'),
                    arguments: {
                        H: { type: ArgumentType.NUMBER, defaultValue: 20 }
                    },
                    func: 'set_jump_height'
                },
                {
                    opcode: 'get_jump_height',
                    blockType: BlockType.REPORTER,
                    text: tr('get_jump_height', 'jump height'),
                    func: 'get_jump_height'
                }
            ],
            menus: {
                moveModes: { acceptReporters: true, items: menuItems('moveModes', ['fast', 'linear', 'jump', 'jump linear']) },
                axises: { acceptReporters: true, items: ['x', 'y', 'z'] },
                arcDirections: { acceptReporters: true, items: menuItems('arcDirections', ['clockwise', 'counter-clockwise']) },
                stepperStates: { acceptReporters: true, items: menuItems('stepperStates', ['enable', 'disable']) },
                pumpStates: { acceptReporters: true, items: menuItems('pumpStates', ['in', 'out', 'release', 'stop']) },
                softGripperStates: { acceptReporters: true, items: menuItems('softGripperStates', ['pick', 'open', 'nature', 'stop']) },
                rotaryRotateMode: { acceptReporters: true, items: menuItems('rotaryRotateMode', ['relative', 'absolute']) },
                frontendModules: { acceptReporters: true, items: menuItems('frontendModules', ['pen', 'laser', 'pump', '3d', 'rotary']) }
            }
        };
    }

    firmware_version() {
        return this.doCmd(armCmdGen.firmwareVersion()).then((res) => this._matchStr((res || []).join(' '), /V([\w.]+)/, ''));
    }

    hardware_version() {
        return this.doCmd(armCmdGen.hardwareVersion()).then((res) => this._matchStr((res || []).join(' '), /V([\w.]+)/, ''));
    }

    go_home() {
        return this.doCmd(armCmdGen.goHome()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    get_axis_pos(args) {
        const axis = (args && args.AXIS) || 'x';
        return this.getPosition().then((res) => (res && res[axis] !== undefined ? res[axis] : 0));
    }

    set_workorigin() {
        return this.doCmd(armCmdGen.setWorkorigin()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    reset_workorigin() {
        return this.doCmd(armCmdGen.resetWorkorigin()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    set_movement_speed(args) {
        const f = Number((args && args.F) ?? 2000);
        return this.doCmd(armCmdGen.setMovementSpeed(f)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    async move_to(args) {
        const mode = String((args && args.MODE) || 'fast');
        const x = parseFloat((args && args.X) ?? 0);
        const y = parseFloat((args && args.Y) ?? 300);
        const z = parseFloat((args && args.Z) ?? 0);
        const jump = mode.indexOf('jump') !== -1;
        const linear = mode.indexOf('linear') !== -1;
        let jumpZ = 0;
        if (jump) {
            const currentZ = (await this.getPosition()).z;
            jumpZ = Math.max(currentZ + this.jumpHeight, z + this.jumpHeight);
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: jumpZ }));
        }
        await this.doCmd(armCmdGen.absoluteMovementMode());
        const res = await this.doCmd(armCmdGen.move(linear, { x, y, z: jump ? jumpZ : z }));
        if (jump) {
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z }));
        }
        return res && res.length ? res[res.length - 1] : '';
    }

    async move_axis_to(args) {
        const mode = String((args && args.MODE) || 'fast');
        const axis = String((args && args.AXIS) || 'x');
        const value = parseFloat((args && args.VALUE) ?? 0);
        const jump = mode.indexOf('jump') !== -1;
        const linear = mode.indexOf('linear') !== -1;
        let jumpZ = 0;
        let toZ = 0;
        if (jump) {
            const currentZ = (await this.getPosition()).z;
            jumpZ = axis === 'z' ? Math.max(currentZ + this.jumpHeight, value + this.jumpHeight) : currentZ + this.jumpHeight;
            toZ = axis === 'z' ? value : currentZ;
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: jumpZ }));
        }
        await this.doCmd(armCmdGen.absoluteMovementMode());
        const res = await this.doCmd(armCmdGen.move(linear, { [axis]: value }));
        if (jump) {
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: toZ }));
        }
        return res && res.length ? res[res.length - 1] : '';
    }

    async move(args) {
        const mode = String((args && args.MODE) || 'fast');
        const x = parseFloat((args && args.X) ?? 0);
        const y = parseFloat((args && args.Y) ?? 0);
        const z = parseFloat((args && args.Z) ?? 0);
        const jump = mode.indexOf('jump') !== -1;
        const linear = mode.indexOf('linear') !== -1;
        let jumpZ = 0;
        let toZ = 0;
        if (jump) {
            const currentZ = (await this.getPosition()).z;
            jumpZ = Math.max(currentZ + this.jumpHeight, currentZ + z + this.jumpHeight);
            toZ = currentZ + z;
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: jumpZ }));
        }
        await this.doCmd(armCmdGen.relativeMovementMode());
        const res = await this.doCmd(armCmdGen.move(linear, jump ? { x, y } : { x, y, z }));
        if (jump) {
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: toZ }));
        }
        return res && res.length ? res[res.length - 1] : '';
    }

    async move_axis(args) {
        const mode = String((args && args.MODE) || 'fast');
        const axis = String((args && args.AXIS) || 'x');
        const value = parseFloat((args && args.VALUE) ?? 0);
        const jump = mode.indexOf('jump') !== -1;
        const linear = mode.indexOf('linear') !== -1;
        let jumpZ = 0;
        let toZ = 0;
        if (jump) {
            const currentZ = (await this.getPosition()).z;
            jumpZ = axis === 'z' ? Math.max(currentZ + this.jumpHeight, currentZ + value + this.jumpHeight) : currentZ + this.jumpHeight;
            toZ = axis === 'z' ? currentZ + value : currentZ;
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: jumpZ }));
        }
        await this.doCmd(armCmdGen.relativeMovementMode());
        const res = await this.doCmd(armCmdGen.move(linear, { [axis]: value }));
        if (jump) {
            await this.doCmd(armCmdGen.absoluteMovementMode());
            await this.doCmd(armCmdGen.move(true, { z: toZ }));
        }
        return res && res.length ? res[res.length - 1] : '';
    }

    arc_move_r(args) {
        return this.doCmd(armCmdGen.arcMove(args.MODE === 'clockwise', { x: args.X, y: args.Y }, args.R)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    arc_move_center(args) {
        return this.doCmd(armCmdGen.arcMove(args.MODE === 'clockwise', { x: args.X, y: args.Y }, 0, args.I, args.J)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    arc_move_z_r(args) {
        return this.doCmd(armCmdGen.arcMove(args.MODE === 'clockwise', { x: args.X, y: args.Y, z: args.Z }, args.R)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    arc_move_z_center(args) {
        return this.doCmd(armCmdGen.arcMove(args.MODE === 'clockwise', { x: args.X, y: args.Y, z: args.Z }, 0, args.I, args.J)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    laser_on(args) {
        const dutycycle = Number((args && args.DUTYCYCLE) ?? 30);
        return this.doCmd(armCmdGen.laserOn((255 * dutycycle) / 100)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    laser_off() {
        return this.doCmd(armCmdGen.laserOff()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    set_pump(args) {
        return this.doCmd(armCmdGen.pump(args && args.STATE)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    set_soft_gripper(args) {
        const map = { pick: 'out', open: 'in', nature: 'release', stop: 'stop' };
        return this.doCmd(armCmdGen.pump(map[args && args.STATE] || 'stop')).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    rotary_init() {
        return this.doCmd(armCmdGen.rotaryInit()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    rotary_version() {
        return this.doCmd(armCmdGen.rotaryVersion()).then((res) => this._matchStr((res || []).join(' '), /V([\w.]+)/, ''));
    }

    rotary_pos() {
        return this.doCmd(armCmdGen.rotaryGetPos()).then((res) => this._matchNum((res || []).join(' '), /=\s*([-+]?\d*\.\d+|\d+)/, 0));
    }

    rotary_rotate(args) {
        const mode = args && args.MODE;
        const angle = Number((args && args.ANGLE) ?? 90);
        const cmd = mode === 'absolute' ? armCmdGen.rotaryAbsoluteRotating(angle) : armCmdGen.rotaryRelativeRotating(angle);
        return this.doCmd(cmd).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    rotary_continuously_rotate(args) {
        return this.doCmd(armCmdGen.rotaryContinuousRotating(Number((args && args.SPEED) ?? 50))).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    rotary_stop_rotating() {
        return this.doCmd(armCmdGen.rotaryContinuousRotating(0)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    set_stepper(args) {
        return this.doCmd(armCmdGen.setStepper((args && args.STATE) === 'enable')).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    get_axis_encoder_pos(args) {
        const axis = (args && args.AXIS) || 'x';
        return this.getEncoderPosition().then((res) => (res && res[axis] !== undefined ? res[axis] : 0));
    }

    move_to_encoder_pos(args) {
        return this.doCmd(armCmdGen.moveToEncoderPos(args.X, args.Y, args.Z)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    pause_ms(args) {
        return this.doCmd(armCmdGen.pauseMS(Number((args && args.MS) ?? 1000))).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    wait_finish() {
        return this.doCmd(armCmdGen.waitFinish()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    quick_stop() {
        return this.doCmd(armCmdGen.quickStop()).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    emergency_stop() {
        return this.write(armCmdGen.emergencyStop() + '\r\n');
    }

    set_frontend_module(args) {
        return this.doCmd(armCmdGen.setFrontEndModule(args && args.MODULE)).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    get_frontend_module() {
        return this.doCmd(armCmdGen.getFrontEndModule()).then((res) => this._matchStr((res || []).join(' '), /is (\w+)/, ''));
    }

    set_acceleration(args) {
        return this.doCmd(armCmdGen.setAcceleration(Number((args && args.A) ?? 60))).then((res) => (res && res.length ? res[res.length - 1] : ''));
    }

    get_acceleration() {
        return this.getAcceleration().then((res) => (res ? res.printing : 0));
    }

    set_jump_height(args) {
        this.jumpHeight = Number((args && args.H) ?? 20);
    }

    get_jump_height() {
        return this.jumpHeight;
    }
}

module.exports = RotricsDexArmExtension;