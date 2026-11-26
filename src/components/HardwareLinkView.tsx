import React, { useEffect, useRef, useState } from 'react';
import {
  Cable,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  Smartphone,
  Terminal,
  Usb,
} from 'lucide-react';

type SimDeviceProfileId = 'camon20' | 'camon20_pro' | 'aosp_ref';

interface SimDeviceProfile {
  id: SimDeviceProfileId;
  model: string;
  codename: string;
  os: string;
  abi: string;
  vidPid: string;
  busNode: string;
  serial: string;
  linkSpeed: string;
  payloadMb: number;
}

const SIM_PROFILES: Record<SimDeviceProfileId, SimDeviceProfile> = {
  camon20: {
    id: 'camon20',
    model: 'Tecno Camon 20',
    codename: 'TECNO-CK6n',
    os: 'Android 13 · HiOS 13',
    abi: 'arm64-v8a',
    vidPid: '0x0e8d:0x201c (MediaTek)',
    busNode: '/dev/bus/usb/001/007',
    serial: '098421436A004912',
    linkSpeed: '480 Mbps (USB 2.0 High-Speed)',
    payloadMb: 5.4,
  },
  camon20_pro: {
    id: 'camon20_pro',
    model: 'Tecno Camon 20 Pro 5G',
    codename: 'TECNO-CK8n',
    os: 'Android 14 · HiOS 14',
    abi: 'arm64-v8a',
    vidPid: '0x0e8d:0x2048 (MediaTek)',
    busNode: '/dev/bus/usb/002/004',
    serial: '104928175B008341',
    linkSpeed: '5 Gbps (USB 3.2 Gen 1)',
    payloadMb: 5.4,
  },
  aosp_ref: {
    id: 'aosp_ref',
    model: 'Android Reference Handset',
    codename: 'AOSP-ARM64',
    os: 'Android 14 · Stock',
    abi: 'arm64-v8a',
    vidPid: '0x18d1:0x4ee7 (Google ADB)',
    busNode: '/dev/bus/usb/001/011',
    serial: '8B2X1094F',
    linkSpeed: '5 Gbps (USB 3.2 Gen 1)',
    payloadMb: 5.8,
  },
};

type StageState = 'pending' | 'active' | 'done';

interface TransferStage {
  id: string;
  label: string;
  detail: string;
  state: StageState;
}

interface UsbLogLine {
  id: string;
  ts: string;
  level: 'INFO' | 'SYNC' | 'OK';
  message: string;
}

const INITIAL_STAGES: TransferStage[] = [
  {
    id: 'st-abi',
    label: '01. Verify APK Manifest & ABI Target',
    detail: 'Confirm arm64-v8a binary compatibility and SHA-256 package digest',
    state: 'pending',
  },
  {
    id: 'st-adb',
    label: '02. Claim USB Endpoint & ADB RSA Handshake',
    detail: 'Authenticate host key against device /data/misc/adb/adb_keys',
    state: 'pending',
  },
  {
    id: 'st-push',
    label: '03. Stream APK Chunks to /data/local/tmp',
    detail: 'Transferring signed alfreds-security-arm64.apk over USB bulk pipe',
    state: 'pending',
  },
  {
    id: 'st-pm',
    label: '04. PackageManager Verification (pm install -r)',
    detail: 'Validate v2/v3 APK signature block and register VpnService intent',
    state: 'pending',
  },
  {
    id: 'st-arm',
    label: '05. Arm Security Daemon & Complete',
    detail: 'Initialize Wi-Fi AP watchdog, DoH resolver lock, and ARP guard',
    state: 'pending',
  },
];

function nowTs(): string {
  return new Date().toTimeString().slice(0, 8);
}

export const HardwareLinkView: React.FC = () => {
  const [profileId, setProfileId] = useState<SimDeviceProfileId>('camon20');
  const [scanning, setScanning] = useState(false);
  const [connected, setConnected] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [flashDone, setFlashDone] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [stages, setStages] = useState<TransferStage[]>(INITIAL_STAGES);
  const [logs, setLogs] = useState<UsbLogLine[]>([
    {
      id: 'init-1',
      ts: nowTs(),
      level: 'INFO',
      message: 'USB host monitor idle. Connect Android device or run simulated bus scan.',
    },
  ]);

  const timersRef = useRef<number[]>([]);
  const profile = SIM_PROFILES[profileId];

  const clearPendingTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearPendingTimers();
  }, []);

  const appendLog = (level: UsbLogLine['level'], message: string) => {
    setLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ts: nowTs(),
        level,
        message,
      },
      ...prev.slice(0, 39),
    ]);
  };

  const handleScanUsb = () => {
    clearPendingTimers();
    setScanning(true);
    setConnected(false);
    setFlashing(false);
    setFlashDone(false);
    setProgressPct(0);
    setStages(INITIAL_STAGES);
    appendLog('INFO', `Scanning USB host controllers for ${profile.model}...`);

    const t1 = window.setTimeout(() => {
      setScanning(false);
      setConnected(true);
      appendLog(
        'OK',
        `Detected ${profile.model} (${profile.codename}) on ${profile.busNode} · VID/PID ${profile.vidPid}`
      );
      appendLog(
        'INFO',
        `ADB interface ready · Serial ${profile.serial} · ABI ${profile.abi}`
      );
    }, 650);
    timersRef.current.push(t1);
  };

  const handleProbeWebUsb = async () => {
    const navUsb = (navigator as Navigator & {
      usb?: {
        requestDevice: (opts: { filters: Array<Record<string, number>> }) => Promise<{
          productName?: string;
          vendorId: number;
          productId: number;
        }>;
      };
    }).usb;

    if (!navUsb) {
      appendLog('INFO', 'Browser WebUSB API unavailable in this context; using simulated USB link.');
      return;
    }

    try {
      const dev = await navUsb.requestDevice({
        filters: [{ vendorId: 0x0e8d }, { vendorId: 0x18d1 }, { classCode: 0x06 }],
      });
      setConnected(true);
      appendLog(
        'OK',
        `Physical WebUSB device paired: ${dev.productName || 'Android Device'} (0x${dev.vendorId
          .toString(16)
          .padStart(4, '0')}:0x${dev.productId.toString(16).padStart(4, '0')})`
      );
    } catch (err) {
      appendLog(
        'INFO',
        `WebUSB prompt closed (${(err as Error).name || 'cancelled'}); simulated link remains available.`
      );
    }
  };

  const handleSyncAndFlash = () => {
    if (!connected || flashing) return;
    clearPendingTimers();
    setFlashing(true);
    setFlashDone(false);
    setProgressPct(4);

    const setStageState = (idx: number, state: StageState) => {
      setStages((prev) =>
        prev.map((s, i) => {
          if (i < idx) return { ...s, state: 'done' };
          if (i === idx) return { ...s, state };
          return { ...s, state: 'pending' };
        })
      );
    };

    setStageState(0, 'active');
    appendLog(
      'SYNC',
      `Initiating APK transfer protocol to ${profile.model} (${profile.serial})...`
    );

    const steps: Array<{ delay: number; stageIdx: number; pct: number; msg: string; level: UsbLogLine['level'] }> = [
      {
        delay: 450,
        stageIdx: 1,
        pct: 20,
        msg: `ABI verified (${profile.abi}) · SHA-256: 9f4c82b1...e71a · Starting ADB RSA handshake`,
        level: 'SYNC',
      },
      {
        delay: 950,
        stageIdx: 2,
        pct: 48,
        msg: `USB bulk pipe claimed (${profile.linkSpeed}) · Streaming ${profile.payloadMb} MB payload...`,
        level: 'SYNC',
      },
      {
        delay: 1550,
        stageIdx: 3,
        pct: 78,
        msg: `100% chunks ACKed at /data/local/tmp/alfreds-security.apk · Running pm install -r`,
        level: 'SYNC',
      },
      {
        delay: 2150,
        stageIdx: 4,
        pct: 94,
        msg: `APK signature verified · Registering SentinelVpnService & WifiThreatScanner`,
        level: 'SYNC',
      },
    ];

    steps.forEach((step) => {
      const id = window.setTimeout(() => {
        setStageState(step.stageIdx, 'active');
        setProgressPct(step.pct);
        appendLog(step.level, step.msg);
      }, step.delay);
      timersRef.current.push(id);
    });

    const finalId = window.setTimeout(() => {
      setStages((prev) => prev.map((s) => ({ ...s, state: 'done' })));
      setProgressPct(100);
      setFlashing(false);
      setFlashDone(true);
      appendLog(
        'OK',
        `Sync & Flash complete on ${profile.model}. Alfred's Security APK protocol finished cleanly.`
      );
    }, 2650);
    timersRef.current.push(finalId);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md border border-zinc-700 bg-[#080B0A] flex items-center justify-center shrink-0">
              <Cable className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Hardware Link — USB Device Detection & APK Sync
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Simulated USB bus handshake and APK transfer pipeline for connected Android targets
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={profileId}
              onChange={(e) => {
                setProfileId(e.target.value as SimDeviceProfileId);
                setConnected(false);
                setFlashDone(false);
                setProgressPct(0);
                setStages(INITIAL_STAGES);
              }}
              aria-label="Select simulated USB Android device"
              className="px-3 py-2 text-xs bg-[#080B0A] border border-zinc-800 rounded-md text-zinc-200 focus:outline-none focus:border-zinc-600"
            >
              <option value="camon20">Tecno Camon 20 (CK6n)</option>
              <option value="camon20_pro">Tecno Camon 20 Pro 5G (CK8n)</option>
              <option value="aosp_ref">Android 14 Reference</option>
            </select>

            <button
              type="button"
              onClick={handleScanUsb}
              disabled={scanning || flashing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Scanning USB...' : 'Detect USB Device'}
            </button>

            <button
              type="button"
              onClick={handleProbeWebUsb}
              disabled={flashing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-800 bg-[#080B0A] hover:bg-zinc-900 text-zinc-300 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Usb className="w-3.5 h-3.5" />
              WebUSB Probe
            </button>

            <button
              type="button"
              onClick={handleSyncAndFlash}
              disabled={!connected || flashing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {flashing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {flashing ? 'Syncing & Flashing...' : 'Sync & Flash'}
            </button>
          </div>
        </div>
      </section>

      {/* Connected Device Telemetry Grid */}
      <section className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        {!connected ? (
          <div className="py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-zinc-500 shrink-0" />
              <div className="text-xs">
                <div className="font-medium text-zinc-200">
                  No Android USB Link Active
                </div>
                <div className="text-zinc-400 mt-0.5">
                  Click <strong>Detect USB Device</strong> to simulate enumerating {profile.model} over USB-C before initiating Sync &amp; Flash.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleScanUsb}
              className="px-3 py-1.5 text-xs font-medium border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              Enumerate {profile.model}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
            <div>
              <div className="text-zinc-500">Detected Target</div>
              <div className="font-semibold text-zinc-100 mt-1">{profile.model}</div>
              <div className="font-mono text-zinc-400 mt-0.5">{profile.codename}</div>
            </div>
            <div>
              <div className="text-zinc-500">OS / ABI</div>
              <div className="font-mono text-zinc-100 mt-1">{profile.abi}</div>
              <div className="text-zinc-400 mt-0.5">{profile.os}</div>
            </div>
            <div>
              <div className="text-zinc-500">USB Host Endpoint</div>
              <div className="font-mono tabular-nums text-zinc-100 mt-1">{profile.busNode}</div>
              <div className="font-mono text-zinc-400 mt-0.5 truncate">{profile.vidPid}</div>
            </div>
            <div>
              <div className="text-zinc-500">ADB Serial</div>
              <div className="font-mono tabular-nums text-emerald-400 mt-1">{profile.serial}</div>
              <div className="text-zinc-400 mt-0.5">RSA Authorized</div>
            </div>
            <div>
              <div className="text-zinc-500">Transfer Bandwidth</div>
              <div className="font-mono tabular-nums text-zinc-100 mt-1">{profile.linkSpeed}</div>
              <div className="font-mono tabular-nums text-zinc-400 mt-0.5">
                Payload {profile.payloadMb} MB
              </div>
            </div>
          </div>
        )}
      </section>

      {/* APK Transfer Protocol Progress & Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 border border-zinc-800 bg-[#0D1211] rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                APK Transfer Protocol Pipeline
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Simulated USB staging, RSA key check, and PackageManager verification
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs font-semibold text-emerald-400">
              {progressPct}%
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 bg-[#080B0A] border border-zinc-800 rounded overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="divide-y divide-zinc-800/70">
            {stages.map((st) => (
              <div
                key={st.id}
                className="py-3 flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <div
                    className={`font-medium font-mono ${
                      st.state === 'done'
                        ? 'text-emerald-400'
                        : st.state === 'active'
                        ? 'text-zinc-100'
                        : 'text-zinc-400'
                    }`}
                  >
                    {st.label}
                  </div>
                  <div className="text-zinc-500 mt-0.5">{st.detail}</div>
                </div>
                <span className="shrink-0 font-mono">
                  {st.state === 'done' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      OK
                    </span>
                  ) : st.state === 'active' ? (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Running
                    </span>
                  ) : (
                    <span className="text-zinc-600">Queued</span>
                  )}
                </span>
              </div>
            ))}
          </div>

          {flashDone && (
            <div className="border border-emerald-500/40 bg-emerald-500/10 rounded-md p-3 text-xs text-emerald-300">
              Simulated Sync &amp; Flash succeeded for {profile.model}. To perform a real USB flash
              from Kali Linux, open <strong>Packages &amp; Transfer</strong> to download the{' '}
              <code>.deb</code> or Android project <code>.zip</code> and run{' '}
              <code>alfreds-security --usb-push</code>.
            </div>
          )}
        </section>

        {/* Live USB Handshake Console */}
        <section className="lg:col-span-5 border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 bg-[#090D0C] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>USB Handshake Transcript</span>
            </div>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="p-3 max-h-[380px] overflow-y-auto space-y-2 font-mono text-xs">
            {logs.length === 0 ? (
              <div className="py-8 text-center text-zinc-500">Transcript cleared.</div>
            ) : (
              logs.map((line) => (
                <div
                  key={line.id}
                  className="border-b border-zinc-800/50 pb-2 last:border-b-0 leading-relaxed"
                >
                  <span className="text-zinc-500 tabular-nums mr-2">{line.ts}</span>
                  <span
                    className={`font-semibold mr-2 ${
                      line.level === 'OK'
                        ? 'text-emerald-400'
                        : line.level === 'SYNC'
                        ? 'text-amber-400'
                        : 'text-zinc-400'
                    }`}
                  >
                    [{line.level}]
                  </span>
                  <span className="text-zinc-200">{line.message}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
