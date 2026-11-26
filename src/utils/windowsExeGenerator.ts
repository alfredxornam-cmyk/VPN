import { ApkBuildConfig } from '../types/security';
import { ZipFileEntry } from './zipBuilder';

export function generateWindowsExeKitFiles(config: ApkBuildConfig): ZipFileEntry[] {
  const launcherC = `/*
 * ${config.appName} - Windows Desktop Launcher (.exe source)
 * Compiles cleanly with MinGW-w64 (x86_64-w64-mingw32-gcc / gcc) or MSVC cl.exe.
 * Launches the local security console in Microsoft Edge / Chrome App Mode
 * and provides native Gpg4win CLI bridging for encrypted .pgp text files.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <windows.h>
#endif

static void print_usage(void) {
    printf("${config.appName} v${config.versionName} (Windows x64 Launcher)\\n");
    printf("Usage:\\n");
    printf("  alfreds-security.exe                 Launch desktop security console\\n");
    printf("  alfreds-security.exe --pgp-keygen    Generate local PGP key via Gpg4win\\n");
    printf("  alfreds-security.exe --audit         Display local Windows firewall & port summary\\n");
}

int main(int argc, char **argv) {
    if (argc > 1 && strcmp(argv[1], "--help") == 0) {
        print_usage();
        return 0;
    }

    if (argc > 1 && strcmp(argv[1], "--pgp-keygen") == 0) {
        printf("[*] Invoking local OpenPGP key generator (requires Gpg4win / gpg.exe)...\\n");
        return system("gpg --full-generate-key");
    }

    if (argc > 1 && strcmp(argv[1], "--audit") == 0) {
        printf("[*] Auditing active TCP/UDP listening sockets on Windows host...\\n");
        return system("netstat -ano | findstr LISTENING");
    }

#ifdef _WIN32
    const char *appUrl = "http://localhost:3000";
    char cmd[512];
    snprintf(cmd, sizeof(cmd), "start msedge --app=%s", appUrl);
    int rc = system(cmd);
    if (rc != 0) {
        ShellExecuteA(NULL, "open", appUrl, NULL, NULL, SW_SHOWNORMAL);
    }
#else
    printf("Compile and run on Windows 10/11 x64.\\n");
#endif
    return 0;
}
`;

  const desktopPy = `#!/usr/bin/env python3
"""
${config.appName} v${config.versionName} - Windows Standalone Launcher & Local PGP Vault
Build as standalone .exe on Windows:
  pyinstaller --onefile --windowed --name alfreds-security alfreds-security-win.py
"""
import subprocess
import sys
import tkinter as tk
from tkinter import filedialog, messagebox
import webbrowser


APP_NAME = "${config.appName}"
CONSOLE_URL = "http://localhost:3000"


def launch_console():
    webbrowser.open(CONSOLE_URL)


def run_gpg_encrypt():
    src = filedialog.askopenfilename(title="Select Text File to Encrypt (.txt)")
    if not src:
        return
    recipient = recipient_var.get().strip()
    if not recipient:
        messagebox.showwarning(APP_NAME, "Enter recipient PGP Key ID or email first.")
        return
    out = src + ".pgp"
    res = subprocess.run(
        ["gpg", "--yes", "--armor", "--output", out, "--encrypt", "--recipient", recipient, src],
        capture_output=True,
        text=True,
    )
    if res.returncode == 0:
        messagebox.showinfo(APP_NAME, f"Encrypted file written to:\\n{out}")
    else:
        messagebox.showerror(APP_NAME, res.stderr or "gpg.exe failed. Ensure Gpg4win is installed.")


def run_gpg_decrypt():
    src = filedialog.askopenfilename(
        title="Select Encrypted PGP File (.pgp / .asc)",
        filetypes=[("PGP Files", "*.pgp *.asc *.gpg"), ("All Files", "*.*")],
    )
    if not src:
        return
    out = src[:-4] if src.endswith((".pgp", ".asc", ".gpg")) else src + ".decrypted.txt"
    res = subprocess.run(
        ["gpg", "--yes", "--output", out, "--decrypt", src],
        capture_output=True,
        text=True,
    )
    if res.returncode == 0:
        messagebox.showinfo(APP_NAME, f"Decrypted text saved to:\\n{out}")
    else:
        messagebox.showerror(APP_NAME, res.stderr or "Decryption failed.")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--console":
        launch_console()
        sys.exit(0)

    root = tk.Tk()
    root.title(f"{APP_NAME} :: Windows Vault")
    root.geometry("460x250")
    root.configure(bg="#080B0A")

    tk.Label(root, text=f"{APP_NAME} (Windows Desktop)", fg="#34D399", bg="#080B0A", font=("Segoe UI", 12, "bold")).pack(pady=(16, 4))
    tk.Label(root, text="Local PGP File Encryption & Console Launcher", fg="#A1A1AA", bg="#080B0A", font=("Segoe UI", 9)).pack(pady=(0, 12))

    recipient_var = tk.StringVar()
    tk.Label(root, text="Recipient PGP Email / Key ID:", fg="#D4D4D8", bg="#080B0A", font=("Segoe UI", 9)).pack()
    tk.Entry(root, textvariable=recipient_var, width=42, bg="#0D1211", fg="#F4F4F5", insertbackground="#34D399").pack(pady=6)

    btn_frame = tk.Frame(root, bg="#080B0A")
    btn_frame.pack(pady=14)
    tk.Button(btn_frame, text="Open Console", command=launch_console, bg="#10B981", fg="#050807", padx=10, pady=5).pack(side=tk.LEFT, padx=6)
    tk.Button(btn_frame, text="Encrypt .txt", command=run_gpg_encrypt, bg="#18181B", fg="#E4E4E7", padx=10, pady=5).pack(side=tk.LEFT, padx=6)
    tk.Button(btn_frame, text="Decrypt .pgp", command=run_gpg_decrypt, bg="#18181B", fg="#E4E4E7", padx=10, pady=5).pack(side=tk.LEFT, padx=6)

    root.mainloop()
`;

  const buildBat = `@echo off
setlocal
echo === ${config.appName} :: Windows (.exe) Builder ===

where gcc >nul 2>nul
if %errorlevel%==0 (
  echo [1/2] Compiling native Windows PE executable via MinGW-w64 gcc...
  gcc -O2 -Wall alfreds-security.c -o alfreds-security.exe
  if exist alfreds-security.exe (
    echo [+] Built: %CD%\\alfreds-security.exe
    goto :done
  )
)

where pyinstaller >nul 2>nul
if %errorlevel%==0 (
  echo [1/2] Compiling standalone GUI executable via PyInstaller...
  pyinstaller --onefile --windowed --name alfreds-security alfreds-security-win.py
  if exist dist\\alfreds-security.exe (
    copy /Y dist\\alfreds-security.exe alfreds-security.exe >nul
    echo [+] Built: %CD%\\alfreds-security.exe
    goto :done
  )
)

echo [!] Neither MinGW-w64 gcc nor PyInstaller was found on PATH.
echo     Install one of:
echo       winget install BrechtSanders.WinLibs.POSIX.UCRT
echo       pip install pyinstaller
exit /b 1

:done
echo [2/2] Double-click alfreds-security.exe or run "alfreds-security.exe --help".
pause
`;

  const readmeMd = `# Building ${config.appName} (.exe) on Windows 10/11

This bundle provides the native Windows PE executable source and 1-click build script for **${config.appName} v${config.versionName}**.

## Option 1: Double-Click Build on Windows
1. Extract this archive on your Windows PC.
2. Double-click \`build-windows-exe.bat\`.
   - If **MinGW-w64 (\`gcc\`)** is installed, it compiles \`alfreds-security.c\` into \`alfreds-security.exe\`.
   - If **PyInstaller** is installed (\`pip install pyinstaller\`), it bundles \`alfreds-security-win.py\` into a standalone \`alfreds-security.exe\` with a local PGP file encryption/decryption UI.

## Option 2: Cross-Compile from Kali Linux (MinGW-w64)
\`\`\`bash
sudo apt update && sudo apt install -y mingw-w64
x86_64-w64-mingw32-gcc -O2 alfreds-security.c -o alfreds-security.exe
\`\`\`
Then copy \`alfreds-security.exe\` onto a USB drive or Windows desktop.

## PGP Key Compatibility
All ASCII-armored keys (\`.asc\`) and encrypted text files (\`.pgp\` / \`.asc\`) generated inside the **Secure Messaging** module of ${config.appName} follow OpenPGP RFC 4880/9580 and interoperate directly with **Gpg4win / Kleopatra** on Windows, \`gpg\` on Kali Linux, and **OpenKeychain / PgpVaultManager** on Android.
`;

  return [
    { path: 'BUILD_WINDOWS_EXE.md', content: readmeMd },
    { path: 'build-windows-exe.bat', content: buildBat },
    { path: 'alfreds-security.c', content: launcherC },
    { path: 'alfreds-security-win.py', content: desktopPy },
  ];
}
