import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FolderOutput,
  Info,
  Monitor,
  Package,
  QrCode,
  Share2,
  Smartphone,
  Terminal,
  Usb,
} from 'lucide-react';
import QRCode from 'qrcode';
import { ApkBuildConfig } from '../types/security';
import { generateAndroidProjectFiles } from '../utils/androidProjectGenerator';
import { generateWindowsExeKitFiles } from '../utils/windowsExeGenerator';
import { buildZipBlob } from '../utils/zipBuilder';
import { BRAND_LOGO_SRC, BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { SecureMessagingModule } from './SecureMessagingModule';

type KaliMethod = 'usb_adb' | 'wifi_http' | 'bluetooth' | 'docker_laptop';

export const ApkBuilderView: React.FC = () => {
  const [config, setConfig] = useState<ApkBuildConfig>({
    appName: "Alfred's Security",
    packageName: 'com.alfreds.security',
    versionName: '1.0.0',
    minSdk: 26,
    targetSdk: 35,
    includeVpnTunnel: true,
    includeWifiScanner: true,
    includeDohPinning: true,
    includeArpWatchdog: true,
    includePgpMessaging: true,
    defaultCipher: 'ChaCha20-Poly1305',
  });

  const [inspectorScope, setInspectorScope] = useState<'android' | 'windows'>('android');
  const androidFiles = useMemo(() => generateAndroidProjectFiles(config), [config]);
  const windowsFiles = useMemo(() => generateWindowsExeKitFiles(config), [config]);
  const files = inspectorScope === 'windows' ? windowsFiles : androidFiles;
  const [selectedPath, setSelectedPath] = useState<string>('build-and-send-kali.sh');
  const [copied, setCopied] = useState(false);
  const [cmdCopied, setCmdCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [kaliIp, setKaliIp] = useState('192.168.1.50');
  const [kaliMethod, setKaliMethod] = useState<KaliMethod>('wifi_http');
  const [usbDeviceInfo, setUsbDeviceInfo] = useState<{
    name: string;
    manufacturer: string;
    vendorId: string;
    productId: string;
    serial: string;
  } | null>(null);
  const [usbStatus, setUsbStatus] = useState<string | null>(null);
  const [usbSaving, setUsbSaving] = useState(false);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const apkHttpUrl = `http://${kaliIp || '192.168.1.50'}:8080/alfreds-security.apk`;
  const qrTargetUrl = kaliMethod === 'wifi_http' ? apkHttpUrl : appUrl;
  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  useEffect(() => {
    if (!qrTargetUrl) return;
    QRCode.toDataURL(qrTargetUrl, {
      width: 176,
      margin: 1,
      color: {
        dark: '#34d399',
        light: '#080b0a',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [qrTargetUrl]);

  const kaliCommand = useMemo(() => {
    if (kaliMethod === 'usb_adb') {
      return `unzip alfreds-security-camon20-android-project.zip -d alfreds-apk && cd alfreds-apk && chmod +x build-and-send-kali.sh && ./build-and-send-kali.sh`;
    }
    if (kaliMethod === 'wifi_http') {
      return `unzip alfreds-security-camon20-android-project.zip -d alfreds-apk && cd alfreds-apk && ./gradlew assembleDebug && cp app/build/outputs/apk/debug/*.apk alfreds-security.apk && python3 -m http.server 8080`;
    }
    if (kaliMethod === 'docker_laptop') {
      return `unzip alfreds-security-camon20-android-project.zip -d alfreds-apk && cd alfreds-apk && chmod +x build-apk-docker.sh && ./build-apk-docker.sh`;
    }
    return `unzip alfreds-security-camon20-android-project.zip -d alfreds-apk && cd alfreds-apk && ./gradlew assembleDebug && bluetooth-sendto app/build/outputs/apk/debug/*.apk`;
  }, [kaliMethod]);

  const handleDownloadZip = () => {
    const blob = buildZipBlob(androidFiles);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alfreds-security-camon20-android-project.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadWindowsKit = () => {
    const blob = buildZipBlob(windowsFiles);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alfreds-security-windows-exe-kit.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadLogo = () => {
    const a = document.createElement('a');
    a.href = BRAND_LOGO_SRC;
    a.download = 'alfreds-security-logo.jpg';
    a.click();
  };

  const handleCopyFile = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleCopyKaliCmd = async () => {
    await navigator.clipboard.writeText(kaliCommand);
    setCmdCopied(true);
    setTimeout(() => setCmdCopied(false), 1600);
  };

  const handleCopyLink = async () => {
    if (!appUrl) return;
    await navigator.clipboard.writeText(appUrl);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 1600);
  };

  const handlePhoneToPhoneShare = async () => {
    setShareFeedback(null);
    if (navigator.share) {
      try {
        await navigator.share({
          title: config.appName,
          text: `Open and install ${config.appName} on your Tecno Camon 20:`,
          url: appUrl,
        });
        setShareFeedback('Shared via device share sheet.');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setShareFeedback('Share sheet unavailable; use the QR code or copy link.');
        }
      }
    } else {
      await handleCopyLink();
      setShareFeedback('Direct link copied.');
    }
  };

  const handleDetectUsbPhone = async () => {
    setUsbStatus(null);
    const navUsb = (navigator as Navigator & {
      usb?: {
        requestDevice: (opts: { filters: Array<Record<string, number>> }) => Promise<{
          productName?: string;
          manufacturerName?: string;
          vendorId: number;
          productId: number;
          serialNumber?: string;
        }>;
      };
    }).usb;

    if (!navUsb) {
      setUsbStatus(
        'WebUSB is not exposed in this browser context. Use "Save Android Bundle to USB" or run `alfreds-security --usb-push` from the .deb on Kali.'
      );
      return;
    }

    try {
      const device = await navUsb.requestDevice({
        filters: [
          { vendorId: 0x0e8d }, // MediaTek (Tecno Camon 20)
          { vendorId: 0x2717 }, // Android / Xiaomi
          { vendorId: 0x18d1 }, // Google ADB
          { classCode: 0xff, subclassCode: 0x42, protocolCode: 0x01 }, // ADB interface
          { classCode: 0x06 }, // MTP / PTP
        ],
      });
      setUsbDeviceInfo({
        name: device.productName || 'Android USB Device',
        manufacturer: device.manufacturerName || 'MediaTek / Tecno',
        vendorId: `0x${device.vendorId.toString(16).padStart(4, '0')}`,
        productId: `0x${device.productId.toString(16).padStart(4, '0')}`,
        serial: device.serialNumber || 'Unavailable',
      });
      setUsbStatus('USB cable link detected. Ready to save package to phone storage.');
    } catch (err) {
      const msg = (err as Error).message || '';
      if ((err as Error).name === 'NotFoundError') {
        setUsbStatus(
          'No USB phone selected. Ensure the USB cable supports data and the Tecno Camon 20 is unlocked in File Transfer (MTP) mode.'
        );
      } else {
        setUsbStatus(`WebUSB notice: ${msg || 'Blocked by iframe/browser policy'}. Use "Save Android Bundle to USB" below.`);
      }
    }
  };

  const handleSaveToUsbFolder = async (artifact: 'android_zip' | 'kali_deb') => {
    setUsbSaving(true);
    setUsbStatus(null);
    try {
      const winFs = window as Window & {
        showDirectoryPicker?: (opts?: { mode?: 'readwrite' }) => Promise<{
          name: string;
          getFileHandle: (
            name: string,
            opts: { create: boolean }
          ) => Promise<{
            createWritable: () => Promise<{
              write: (data: Blob) => Promise<void>;
              close: () => Promise<void>;
            }>;
          }>;
        }>;
      };

      const fileName =
        artifact === 'kali_deb'
          ? 'alfreds-security_1.0.0_all.deb'
          : 'alfreds-security-camon20-android-project.zip';

      let payloadBlob: Blob;
      if (artifact === 'kali_deb') {
        const res = await fetch('/downloads/alfreds-security_1.0.0_all.deb');
        if (!res.ok) throw new Error('Unable to fetch .deb package');
        payloadBlob = await res.blob();
      } else {
        payloadBlob = buildZipBlob(androidFiles);
      }

      if (winFs.showDirectoryPicker) {
        const dirHandle = await winFs.showDirectoryPicker({ mode: 'readwrite' });
        const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(payloadBlob);
        await writable.close();
        setUsbStatus(`Saved ${fileName} directly to USB folder "${dirHandle.name}".`);
      } else {
        const url = URL.createObjectURL(payloadBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        setUsbStatus(
          `Saved ${fileName} to Downloads. Drag into your Tecno Camon 20 USB storage folder or run \`alfreds-security --usb-push\`.`
        );
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setUsbStatus(`USB save notice: ${(err as Error).message}`);
      }
    } finally {
      setUsbSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Direct Kali Linux .deb Package Card */}
      <section className="border border-emerald-500/35 bg-[#0D1211] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-3xl">
            <div className="w-10 h-10 rounded-md border border-emerald-500/40 bg-[#080B0A] flex items-center justify-center shrink-0">
              <Package className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-100">
                  Kali Linux Desktop Package (.deb)
                </h2>
                <span className="text-xs font-mono text-emerald-400">
                  alfreds-security_1.0.0_all.deb
                </span>
              </div>
              <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                Real Debian package built with <code className="text-emerald-300">dpkg-deb</code>.
                Installs the offline <strong>Alfred&apos;s Security</strong> console to{' '}
                <code className="text-zinc-200">/opt/alfreds-security</code>, adds an Applications
                menu launcher, and provides <code className="text-emerald-300">alfreds-security --audit</code>{' '}
                and <code className="text-emerald-300">--usb-push</code> for live checks and USB cable transfer.
              </p>
              <div className="mt-2 text-xs font-mono text-zinc-400">
                Install on Kali: sudo apt install ./alfreds-security_1.0.0_all.deb
              </div>
            </div>
          </div>

          <a
            href="/downloads/alfreds-security_1.0.0_all.deb"
            download="alfreds-security_1.0.0_all.deb"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Download .deb for Kali Linux
          </a>
        </div>
      </section>

      {/* Windows Desktop (.exe) Launcher & PGP Vault Kit */}
      <section className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-3xl">
            <div className="w-10 h-10 rounded-md border border-cyan-500/40 bg-[#080B0A] flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-100">
                  Windows Desktop Executable Kit (.exe)
                </h2>
                <span className="text-xs font-mono text-cyan-400">
                  alfreds-security.exe builder
                </span>
              </div>
              <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                Includes native Win32 C launcher (<code className="text-zinc-200">alfreds-security.c</code>),
                standalone Python Tkinter PGP Vault (<code className="text-zinc-200">alfreds-security-win.py</code>),
                and double-click <code className="text-cyan-300">build-windows-exe.bat</code> to compile a genuine
                Windows PE <code className="text-cyan-300">.exe</code> via MinGW-w64 or PyInstaller on Windows 10/11
                (cross-compiling Windows PE binaries is unavailable in this Linux container).
              </p>
              <div className="mt-2 text-xs font-mono text-zinc-400">
                Kali cross-compile: x86_64-w64-mingw32-gcc -O2 alfreds-security.c -o alfreds-security.exe
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setInspectorScope('windows');
                setSelectedPath('build-windows-exe.bat');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-cyan-400" />
              Inspect .exe Source
            </button>
            <button
              type="button"
              onClick={handleDownloadWindowsKit}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-cyan-500/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Windows (.exe) Kit (.zip)
            </button>
          </div>
        </div>
      </section>

      {/* Secure Messaging (Local Android PGP File Vault) */}
      <SecureMessagingModule />

      {/* USB Cable Direct Download & Phone Sync */}
      <section className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 max-w-3xl">
            <div className="w-10 h-10 rounded-md border border-zinc-700 bg-[#080B0A] flex items-center justify-center shrink-0">
              <Usb className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                USB Cable Direct Transfer (Kali PC ↔ Tecno Camon 20)
              </h2>
              <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                Plug your Tecno Camon 20 into your laptop with a USB-C data cable and switch the
                phone USB prompt to <strong className="text-zinc-100">File Transfer (MTP)</strong>.
                Detect the USB connection or write the package directly into your mounted USB phone
                storage folder—or run <code className="text-emerald-300">alfreds-security --usb-push</code>{' '}
                from the installed Kali <code className="text-zinc-100">.deb</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDetectUsbPhone}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Usb className="w-3.5 h-3.5 text-emerald-400" />
              Detect USB Phone
            </button>

            <button
              type="button"
              disabled={usbSaving}
              onClick={() => handleSaveToUsbFolder('android_zip')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <FolderOutput className="w-3.5 h-3.5" />
              Save Android Bundle to USB
            </button>

            <button
              type="button"
              disabled={usbSaving}
              onClick={() => handleSaveToUsbFolder('kali_deb')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-[#080B0A] hover:bg-zinc-900 text-zinc-200 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Save .deb to USB
            </button>
          </div>
        </div>

        {(usbDeviceInfo || usbStatus) && (
          <div className="border border-zinc-800 bg-[#080B0A] rounded-md p-3 text-xs space-y-1.5">
            {usbDeviceInfo && (
              <div className="font-mono text-emerald-300 tabular-nums">
                Connected USB Device: {usbDeviceInfo.name} ({usbDeviceInfo.manufacturer}) · VID{' '}
                {usbDeviceInfo.vendorId} · PID {usbDeviceInfo.productId} · Serial {usbDeviceInfo.serial}
              </div>
            )}
            {usbStatus && <div className="text-zinc-300">{usbStatus}</div>}
          </div>
        )}
      </section>

      {/* Brand Identity + Kali Linux to Tecno Camon 20 Transfer Hub */}
      <section className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <BrandLogo sizeClass="w-16 h-16" roundedClass="rounded-lg" />
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Kali Linux PC → Tecno Camon 20 (.apk Delivery & Brand Mark)
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5 font-mono">
                  Target: arm64-v8a · MediaTek Helio G85/G99 · HiOS Android 13/14
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={handleDownloadLogo}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Save Logo (.jpg)
                  </button>
                  <button
                    type="button"
                    onClick={handlePhoneToPhoneShare}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3 h-3" />
                    Share Web Console
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
                  >
                    {linkCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {linkCopied ? 'Link Copied' : 'Copy Link'}
                  </button>
                  <PWAInstallButton />
                </div>
                {shareFeedback && (
                  <div className="text-xs text-emerald-400 font-mono mt-1.5">{shareFeedback}</div>
                )}
              </div>
            </div>

            {/* Kali Linux Transfer Selector */}
            <div className="border border-zinc-800 bg-[#080B0A] rounded-md p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Kali Linux One-Command Build & Send</span>
                </div>
                <div className="flex flex-wrap items-center gap-1 bg-[#0D1211] border border-zinc-800 rounded p-0.5">
                  {(
                    [
                      ['wifi_http', 'Wi-Fi HTTP + QR'],
                      ['usb_adb', 'USB-C ADB'],
                      ['docker_laptop', 'Docker (Laptop APK)'],
                      ['bluetooth', 'Bluetooth OBEX'],
                    ] as Array<[KaliMethod, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setKaliMethod(id)}
                      className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                        kaliMethod === id
                          ? 'bg-zinc-800 text-emerald-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {kaliMethod === 'wifi_http' && (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-2 text-zinc-400">
                    <span>Kali LAN IP:</span>
                    <input
                      type="text"
                      value={kaliIp}
                      onChange={(e) => setKaliIp(e.target.value)}
                      placeholder="192.168.1.50"
                      className="w-36 px-2.5 py-1 font-mono bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 focus:outline-none focus:border-zinc-600"
                    />
                  </label>
                  <span className="text-zinc-500 font-mono truncate">
                    Phone URL: {apkHttpUrl}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 bg-[#0D1211] border border-zinc-800 rounded px-3 py-2">
                <code className="text-xs font-mono text-emerald-300 overflow-x-auto whitespace-nowrap">
                  {kaliCommand}
                </code>
                <button
                  type="button"
                  onClick={handleCopyKaliCmd}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-zinc-700 hover:border-zinc-500 text-zinc-200 rounded shrink-0 cursor-pointer"
                >
                  {cmdCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {cmdCopied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>

          {/* Dynamic QR Panel */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center border border-zinc-800 bg-[#080B0A] rounded-lg p-4">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR code for Tecno Camon 20 download"
                className="w-40 h-40 rounded border border-zinc-800"
              />
            ) : (
              <div className="w-40 h-40 flex items-center justify-center border border-zinc-800 rounded text-zinc-500">
                <QrCode className="w-10 h-10" />
              </div>
            )}
            <div className="text-xs text-zinc-300 mt-2.5 text-center font-medium">
              {kaliMethod === 'wifi_http'
                ? 'Scan on Tecno Camon 20 to Download .apk'
                : 'Scan on Tecno Camon 20 to Open Console'}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 font-mono truncate max-w-full">
              {qrTargetUrl}
            </div>
          </div>
        </div>
      </section>

      {/* Honest Environment Notice */}
      <div className="border border-amber-500/30 bg-[#0D1211] rounded-lg p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-zinc-300 leading-relaxed space-y-1.5">
          <div>
            <span className="font-semibold text-zinc-100">
              Why a Direct Installable .apk Button Is Not Available Here:
            </span>{' '}
            Producing a valid Android <code className="text-amber-300">.apk</code> requires compiling
            Kotlin/Java into Dalvik bytecode (<code className="text-zinc-100">classes.dex</code>),
            binary resources (<code className="text-zinc-100">aapt2</code>), and an APK v2/v3
            cryptographic signature (<code className="text-zinc-100">apksigner</code>) using the
            Android SDK. This web environment runs only Node/React and does not include the Android
            SDK or Java/Gradle compiler, so a browser cannot emit a valid{' '}
            <code className="text-amber-300">.apk</code> binary directly without failing Android&apos;s
            package parser.
          </div>
          <div className="text-zinc-400">
            <span className="font-medium text-zinc-200">Zero-Command Option on Laptop:</span> Click{' '}
            <strong className="text-zinc-100">Download Project (.zip)</strong> below, extract the
            folder, open it in <strong className="text-zinc-100">Android Studio</strong>, click{' '}
            <strong className="text-zinc-100">Build → Build Bundle(s) / APK(s) → Build APK(s)</strong>,
            and drag the resulting <code className="text-emerald-300">app-debug.apk</code> onto
            your Tecno Camon 20 over USB file transfer (no terminal commands or external HTTP sites
            needed).
          </div>
        </div>
      </div>

      {/* Configurator & Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 border border-zinc-800 bg-[#0D1211] rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-zinc-800">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              APK Manifest & Module Config
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-zinc-400">Application Name</span>
              <input
                type="text"
                value={config.appName}
                onChange={(e) => setConfig({ ...config, appName: e.target.value })}
                className="w-full px-3 py-2 bg-[#080B0A] border border-zinc-800 rounded text-zinc-100 focus:outline-none focus:border-zinc-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-zinc-400">Android Package ID</span>
              <input
                type="text"
                value={config.packageName}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    packageName: e.target.value.replace(/[^a-zA-Z0-9._]/g, ''),
                  })
                }
                className="w-full px-3 py-2 font-mono bg-[#080B0A] border border-zinc-800 rounded text-zinc-100 focus:outline-none focus:border-zinc-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-zinc-400">Min SDK</span>
                <input
                  type="number"
                  min={24}
                  max={35}
                  value={config.minSdk}
                  onChange={(e) =>
                    setConfig({ ...config, minSdk: Number(e.target.value) || 26 })
                  }
                  className="w-full px-3 py-2 font-mono tabular-nums bg-[#080B0A] border border-zinc-800 rounded text-zinc-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-zinc-400">Target SDK</span>
                <input
                  type="number"
                  min={30}
                  max={36}
                  value={config.targetSdk}
                  onChange={(e) =>
                    setConfig({ ...config, targetSdk: Number(e.target.value) || 35 })
                  }
                  className="w-full px-3 py-2 font-mono tabular-nums bg-[#080B0A] border border-zinc-800 rounded text-zinc-100"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-zinc-400">Default Tunnel Cipher</span>
              <select
                value={config.defaultCipher}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    defaultCipher: e.target.value as ApkBuildConfig['defaultCipher'],
                  })
                }
                className="w-full px-3 py-2 bg-[#080B0A] border border-zinc-800 rounded text-zinc-100"
              >
                <option value="ChaCha20-Poly1305">ChaCha20-Poly1305 (ARM64 NEON Optimized)</option>
                <option value="AES-256-GCM">AES-256-GCM (Hardware Crypto)</option>
              </select>
            </label>

            <div className="pt-2 space-y-2 border-t border-zinc-800">
              <span className="block text-zinc-400 font-medium">
                Included Native Modules
              </span>
              {(
                [
                  ['includeVpnTunnel', 'Android VpnService Packet Loop'],
                  ['includeWifiScanner', 'WifiManager Evil Twin Scanner'],
                  ['includeDohPinning', 'DNS-over-HTTPS UDP/53 Blocker'],
                  ['includeArpWatchdog', 'ARP & Gateway Watchdog'],
                  ['includePgpMessaging', 'OpenPGP Local Keygen & File Vault'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center justify-between py-1 text-zinc-200 cursor-pointer"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={config[field]}
                    onChange={(e) =>
                      setConfig({ ...config, [field]: e.target.checked })
                    }
                    className="accent-emerald-400 w-4 h-4 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Kali + Android Project (.zip)
          </button>
        </div>

        {/* Live Source Inspector */}
        <div className="lg:col-span-8 border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-zinc-800 bg-[#090D0C]">
            <div className="flex items-center gap-2 overflow-x-auto">
              <div className="inline-flex rounded border border-zinc-800 bg-[#080B0A] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setInspectorScope('android');
                    setSelectedPath('build-and-send-kali.sh');
                  }}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
                    inspectorScope === 'android'
                      ? 'bg-zinc-800 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Android / Kali
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectorScope('windows');
                    setSelectedPath('build-windows-exe.bat');
                  }}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer whitespace-nowrap ${
                    inspectorScope === 'windows'
                      ? 'bg-zinc-800 text-cyan-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Windows (.exe)
                </button>
              </div>
              <Code2 className="w-4 h-4 text-zinc-400 shrink-0" />
              {files.map((f) => {
                const shortName = f.path.split('/').pop();
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setSelectedPath(f.path)}
                    className={`px-2.5 py-1 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeFile.path === f.path
                        ? 'bg-zinc-800 text-emerald-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCopyFile}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-zinc-700 hover:border-zinc-500 text-zinc-200 rounded transition-colors shrink-0 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="px-4 py-2 border-b border-zinc-800/70 text-xs font-mono text-zinc-500">
            {activeFile.path}
          </div>

          <pre className="p-4 text-xs font-mono text-zinc-200 overflow-x-auto max-h-[460px] overflow-y-auto leading-relaxed">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
