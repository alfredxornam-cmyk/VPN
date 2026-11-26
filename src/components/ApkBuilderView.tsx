import React, { useMemo, useState } from 'react';
import { Code2, Copy, Download, Info, Smartphone } from 'lucide-react';
import { ApkBuildConfig } from '../types/security';
import { generateAndroidProjectFiles } from '../utils/androidProjectGenerator';
import { buildZipBlob } from '../utils/zipBuilder';

export const ApkBuilderView: React.FC = () => {
  const [config, setConfig] = useState<ApkBuildConfig>({
    appName: 'SentinelNet Shield',
    packageName: 'com.sentinelnet.shield',
    versionName: '1.0.0',
    minSdk: 26,
    targetSdk: 35,
    includeVpnTunnel: true,
    includeWifiScanner: true,
    includeDohPinning: true,
    includeArpWatchdog: true,
    defaultCipher: 'ChaCha20-Poly1305',
  });

  const files = useMemo(() => generateAndroidProjectFiles(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>(files[1]?.path || files[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleDownloadZip = () => {
    const blob = buildZipBlob(files);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.appName.toLowerCase().replace(/\s+/g, '-')}-android-project.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyFile = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Honest Environment Notice */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-zinc-300 leading-relaxed">
          <span className="font-semibold text-zinc-100">Android Studio APK Source Bundle:</span>{' '}
          Browser web apps cannot natively run Gradle/aapt2 or access Android kernel{' '}
          <code className="text-emerald-300">VpnService</code> and{' '}
          <code className="text-emerald-300">WifiManager</code> hardware APIs directly. Configure your Android build below and download the complete Kotlin + Gradle project archive to compile your signed <code className="text-emerald-300">.apk</code> locally via{' '}
          <code className="text-zinc-100">./gradlew assembleRelease</code>.
        </div>
      </div>

      {/* Configurator & Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Build Form */}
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
                <option value="ChaCha20-Poly1305">ChaCha20-Poly1305 (ARM NEON Optimized)</option>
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
            Download Android Studio Project (.zip)
          </button>
        </div>

        {/* Live Source Inspector */}
        <div className="lg:col-span-8 border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-zinc-800 bg-[#090D0C]">
            <div className="flex items-center gap-2 overflow-x-auto">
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
