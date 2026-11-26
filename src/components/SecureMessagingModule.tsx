import React, { useMemo, useState } from 'react';
import * as openpgp from 'openpgp';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  FileLock2,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';

interface LocalKeyringState {
  identityName: string;
  identityEmail: string;
  algorithmLabel: string;
  fingerprint: string;
  keyId: string;
  createdAt: string;
  publicKeyArmored: string;
  privateKeyArmored: string;
  passphraseProtected: boolean;
}

const KEYRING_STORAGE_KEY = 'alfreds_android_local_pgp_keyring_v1';

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function downloadTextArtifact(content: string, fileName: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export const SecureMessagingModule: React.FC = () => {
  const [ownerName, setOwnerName] = useState('Tecno Camon 20');
  const [ownerEmail, setOwnerEmail] = useState('alfred@camon20.local');
  const [keyAlgo, setKeyAlgo] = useState<'curve25519' | 'rsa4096'>('curve25519');
  const [keyPassphrase, setKeyPassphrase] = useState('');
  const [generatingKey, setGeneratingKey] = useState(false);
  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const [copiedKeyType, setCopiedKeyType] = useState<'pub' | 'priv' | 'cipher' | 'plain' | null>(null);

  const [keyring, setKeyring] = useState<LocalKeyringState | null>(() => {
    try {
      const raw = localStorage.getItem(KEYRING_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LocalKeyringState) : null;
    } catch {
      return null;
    }
  });

  // Encryption panel state
  const [plainFileName, setPlainFileName] = useState('field-report.txt');
  const [plainText, setPlainText] = useState('');
  const [recipientArmoredKey, setRecipientArmoredKey] = useState('');
  const [useCustomRecipient, setUseCustomRecipient] = useState(false);
  const [signOnEncrypt, setSignOnEncrypt] = useState(true);
  const [encryptPassphrase, setEncryptPassphrase] = useState('');
  const [encryptedArmored, setEncryptedArmored] = useState('');
  const [plainSha256, setPlainSha256] = useState('');
  const [encrypting, setEncrypting] = useState(false);

  // Decryption panel state
  const [cipherInput, setCipherInput] = useState('');
  const [cipherBinary, setCipherBinary] = useState<Uint8Array | null>(null);
  const [cipherFileName, setCipherFileName] = useState('message.txt.pgp');
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [decryptedOutput, setDecryptedOutput] = useState('');
  const [decryptedFileName, setDecryptedFileName] = useState('decrypted-message.txt');
  const [signatureVerdict, setSignatureVerdict] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);

  const [statusNotice, setStatusNotice] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  const persistKeyring = (next: LocalKeyringState | null) => {
    setKeyring(next);
    try {
      if (next) {
        localStorage.setItem(KEYRING_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(KEYRING_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleGenerateKeypair = async () => {
    setGeneratingKey(true);
    setStatusNotice(null);
    try {
      const name = ownerName.trim() || 'Tecno Camon 20';
      const email = ownerEmail.trim() || 'alfred@camon20.local';
      const generated = await openpgp.generateKey({
        type: keyAlgo === 'curve25519' ? 'ecc' : 'rsa',
        ...(keyAlgo === 'curve25519' ? { curve: 'curve25519Legacy' } : { rsaBits: 4096 }),
        userIDs: [{ name, email }],
        passphrase: keyPassphrase || undefined,
        format: 'armored',
      });

      const pubKey = await openpgp.readKey({ armoredKey: generated.publicKey });
      const next: LocalKeyringState = {
        identityName: name,
        identityEmail: email,
        algorithmLabel: keyAlgo === 'curve25519' ? 'ECC Curve25519' : 'RSA 4096-bit',
        fingerprint: pubKey.getFingerprint().toUpperCase(),
        keyId: pubKey.getKeyID().toHex().toUpperCase(),
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
        publicKeyArmored: generated.publicKey,
        privateKeyArmored: generated.privateKey,
        passphraseProtected: Boolean(keyPassphrase),
      };
      persistKeyring(next);
      setEncryptPassphrase(keyPassphrase);
      setDecryptPassphrase(keyPassphrase);
      setStatusNotice({
        kind: 'ok',
        text: `Generated local ${next.algorithmLabel} OpenPGP keypair (ID ${next.keyId}).`,
      });
    } catch (err) {
      setStatusNotice({
        kind: 'error',
        text: `Key generation failed: ${(err as Error).message}`,
      });
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleImportKeyFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'recipient_pub' | 'local_priv'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusNotice(null);
    try {
      const text = await file.text();
      if (target === 'recipient_pub') {
        const key = await openpgp.readKey({ armoredKey: text });
        setRecipientArmoredKey(text);
        setUseCustomRecipient(true);
        setStatusNotice({
          kind: 'ok',
          text: `Imported Android/Recipient Public Key (${key.getKeyID().toHex().toUpperCase()}).`,
        });
      } else {
        const priv = await openpgp.readPrivateKey({ armoredKey: text });
        const pubArmored = priv.toPublic().armor();
        const userId = priv.getUserIDs()[0] || 'Imported Android Device';
        const next: LocalKeyringState = {
          identityName: userId,
          identityEmail: '',
          algorithmLabel: priv.getAlgorithmInfo().algorithm.toUpperCase(),
          fingerprint: priv.getFingerprint().toUpperCase(),
          keyId: priv.getKeyID().toHex().toUpperCase(),
          createdAt: priv.getCreationTime().toISOString().replace('T', ' ').slice(0, 19),
          publicKeyArmored: pubArmored,
          privateKeyArmored: text,
          passphraseProtected: !priv.isDecrypted(),
        };
        persistKeyring(next);
        setStatusNotice({
          kind: 'ok',
          text: `Imported Android Private Keypair (${next.keyId}) into local keyring.`,
        });
      }
    } catch (err) {
      setStatusNotice({
        kind: 'error',
        text: `Invalid PGP key file: ${(err as Error).message}`,
      });
    } finally {
      e.target.value = '';
    }
  };

  const handlePlainFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPlainFileName(file.name);
    setPlainText(text);
    setEncryptedArmored('');
    e.target.value = '';
  };

  const handleCipherFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCipherFileName(file.name);
    const buf = new Uint8Array(await file.arrayBuffer());
    const decoded = new TextDecoder().decode(buf);
    if (decoded.includes('-----BEGIN PGP MESSAGE-----')) {
      setCipherInput(decoded);
      setCipherBinary(null);
    } else {
      setCipherBinary(buf);
      setCipherInput(`[Binary OpenPGP payload loaded: ${file.name} (${buf.byteLength} bytes)]`);
    }
    e.target.value = '';
  };

  const handleEncryptTextFile = async () => {
    setStatusNotice(null);
    if (!plainText.trim()) {
      setStatusNotice({ kind: 'error', text: 'Enter text or load a .txt file before encrypting.' });
      return;
    }

    const activePubArmored = useCustomRecipient
      ? recipientArmoredKey.trim()
      : keyring?.publicKeyArmored || '';

    if (!activePubArmored) {
      setStatusNotice({
        kind: 'error',
        text: 'Generate a local PGP keypair or paste an Android public key first.',
      });
      return;
    }

    setEncrypting(true);
    try {
      const encryptionKey = await openpgp.readKey({ armoredKey: activePubArmored });
      let signingKey: openpgp.PrivateKey | undefined;

      if (signOnEncrypt && keyring?.privateKeyArmored) {
        const priv = await openpgp.readPrivateKey({ armoredKey: keyring.privateKeyArmored });
        signingKey = priv.isDecrypted()
          ? priv
          : await openpgp.decryptKey({
              privateKey: priv,
              passphrase: encryptPassphrase,
            });
      }

      const message = await openpgp.createMessage({
        text: plainText,
        filename: plainFileName || 'message.txt',
      });

      const armoredCipher = await openpgp.encrypt({
        message,
        encryptionKeys: encryptionKey,
        signingKeys: signingKey,
        format: 'armored',
      });

      const digest = await sha256Hex(plainText);
      setPlainSha256(digest);
      setEncryptedArmored(armoredCipher);
      setStatusNotice({
        kind: 'ok',
        text: `Encrypted ${plainFileName || 'message.txt'} for Key ID ${encryptionKey.getKeyID().toHex().toUpperCase()}.`,
      });
    } catch (err) {
      setStatusNotice({
        kind: 'error',
        text: `Encryption failed: ${(err as Error).message}`,
      });
    } finally {
      setEncrypting(false);
    }
  };

  const handleDecryptTextFile = async () => {
    setStatusNotice(null);
    setSignatureVerdict(null);
    if (!keyring?.privateKeyArmored) {
      setStatusNotice({
        kind: 'error',
        text: 'Generate or import a local Private Keypair to decrypt files.',
      });
      return;
    }
    if (!cipherBinary && !cipherInput.trim()) {
      setStatusNotice({
        kind: 'error',
        text: 'Paste an armored PGP message or load a .pgp / .asc file to decrypt.',
      });
      return;
    }

    setDecrypting(true);
    try {
      const rawPriv = await openpgp.readPrivateKey({ armoredKey: keyring.privateKeyArmored });
      const decryptionKey = rawPriv.isDecrypted()
        ? rawPriv
        : await openpgp.decryptKey({
            privateKey: rawPriv,
            passphrase: decryptPassphrase,
          });

      const message = cipherBinary
        ? await openpgp.readMessage({ binaryMessage: cipherBinary })
        : await openpgp.readMessage({ armoredMessage: cipherInput.trim() });

      const verificationKeys = keyring.publicKeyArmored
        ? [await openpgp.readKey({ armoredKey: keyring.publicKeyArmored })]
        : undefined;

      const result = await openpgp.decrypt({
        message,
        decryptionKeys: decryptionKey,
        verificationKeys,
        format: 'utf8',
      });

      let sigMsg = 'Unsigned payload (confidentiality only)';
      if (result.signatures.length > 0) {
        try {
          await result.signatures[0].verified;
          sigMsg = `Valid OpenPGP signature verified (${result.signatures[0].keyID.toHex().toUpperCase()})`;
        } catch {
          sigMsg = 'Signature present (signed by external key not in local verification ring)';
        }
      }

      const outName =
        result.filename ||
        (cipherFileName.replace(/\.(pgp|asc|gpg)$/i, '') || 'decrypted-message.txt');

      setDecryptedOutput(result.data);
      setDecryptedFileName(outName.endsWith('.txt') ? outName : `${outName}.txt`);
      setSignatureVerdict(sigMsg);
      setStatusNotice({
        kind: 'ok',
        text: `Decrypted ${outName} cleanly.`,
      });
    } catch (err) {
      setStatusNotice({
        kind: 'error',
        text: `Decryption failed: ${(err as Error).message}`,
      });
    } finally {
      setDecrypting(false);
    }
  };

  const handleCopyValue = async (text: string, label: 'pub' | 'priv' | 'cipher' | 'plain') => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKeyType(label);
    window.setTimeout(() => setCopiedKeyType(null), 1600);
  };

  const plainByteCount = useMemo(() => new TextEncoder().encode(plainText).byteLength, [plainText]);

  return (
    <section className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4 space-y-5">
      {/* Module Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-zinc-800">
        <div className="flex items-start gap-3 max-w-3xl">
          <div className="w-10 h-10 rounded-md border border-emerald-500/40 bg-[#080B0A] flex items-center justify-center shrink-0">
            <FileKey2 className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Secure Messaging · Local Android PGP File Encryption
            </h2>
            <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
              Generate OpenPGP keypairs locally (compatible with{' '}
              <code className="text-emerald-300">PgpVaultManager.kt</code> on Tecno Camon 20,{' '}
              <code className="text-zinc-200">gpg</code> on Kali Linux, and{' '}
              <code className="text-zinc-200">Gpg4win</code> on Windows) to encrypt and decrypt{' '}
              <code className="text-zinc-200">.txt</code> files without transmitting private keys.
            </p>
          </div>
        </div>

        {keyring && (
          <button
            type="button"
            onClick={() => {
              persistKeyring(null);
              setStatusNotice({ kind: 'ok', text: 'Cleared local keyring from browser storage.' });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-700 bg-[#080B0A] hover:border-rose-500/50 text-zinc-300 hover:text-rose-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Keyring
          </button>
        )}
      </div>

      {statusNotice && (
        <div
          className={`px-3 py-2.5 rounded-md border text-xs flex items-center gap-2 ${
            statusNotice.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{statusNotice.text}</span>
        </div>
      )}

      {/* Step 1: Local PGP Keypair Generator & Android Key Import */}
      <div className="border border-zinc-800 bg-[#080B0A] rounded-md p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <span>01. Local Device PGP Keyring</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Import Android Public Key</span>
              <input
                type="file"
                accept=".asc,.pub,.pgp,.txt"
                onChange={(e) => handleImportKeyFile(e, 'recipient_pub')}
                className="sr-only"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Import Private Key (.asc)</span>
              <input
                type="file"
                accept=".asc,.pgp,.key,.txt"
                onChange={(e) => handleImportKeyFile(e, 'local_priv')}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <label className="block space-y-1">
            <span className="text-zinc-400">Device / Owner Name</span>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full px-3 py-2 bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 focus:outline-none focus:border-zinc-600"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-zinc-400">PGP Identity Handle</span>
            <input
              type="text"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              className="w-full px-3 py-2 font-mono bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 focus:outline-none focus:border-zinc-600"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-zinc-400">Key Algorithm</span>
            <select
              value={keyAlgo}
              onChange={(e) => setKeyAlgo(e.target.value as 'curve25519' | 'rsa4096')}
              className="w-full px-3 py-2 bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 focus:outline-none focus:border-zinc-600"
            >
              <option value="curve25519">ECC Curve25519 (Fast ARM64)</option>
              <option value="rsa4096">RSA 4096-bit (Android Keystore)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-zinc-400">Key Passphrase (Optional)</span>
            <input
              type="password"
              value={keyPassphrase}
              onChange={(e) => setKeyPassphrase(e.target.value)}
              placeholder="Leave blank or set passphrase"
              className="w-full px-3 py-2 bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
            />
          </label>

          <div className="flex items-end">
            <button
              type="button"
              disabled={generatingKey}
              onClick={handleGenerateKeypair}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {generatingKey ? 'Generating...' : 'Generate Keypair'}
            </button>
          </div>
        </div>

        {keyring && (
          <div className="pt-3 border-t border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="font-mono text-zinc-300 tabular-nums space-y-0.5">
                <div>
                  Key ID: <span className="text-emerald-400 font-semibold">{keyring.keyId}</span> ·{' '}
                  {keyring.algorithmLabel} · Created {keyring.createdAt}
                </div>
                <div className="text-zinc-400 break-all">
                  Fingerprint: {keyring.fingerprint}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyValue(keyring.publicKeyArmored, 'pub')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  {copiedKeyType === 'pub' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  Copy Public Key
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextArtifact(
                      keyring.publicKeyArmored,
                      `alfreds-public-${keyring.keyId.toLowerCase()}.asc`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Public (.asc)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrivateKey((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  {showPrivateKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {showPrivateKey ? 'Hide Private' : 'Inspect Private'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextArtifact(
                      keyring.privateKeyArmored,
                      `alfreds-private-${keyring.keyId.toLowerCase()}.asc`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 rounded cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Backup Private (.asc)
                </button>
              </div>
            </div>

            {showPrivateKey && (
              <pre className="p-3 bg-[#0D1211] border border-zinc-800 rounded text-[11px] font-mono text-amber-200/90 overflow-x-auto max-h-40">
                <code>{keyring.privateKeyArmored}</code>
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Step 2: Encrypt Text File & Decrypt Text File Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Encrypt Text File */}
        <div className="border border-zinc-800 bg-[#080B0A] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <FileLock2 className="w-4 h-4 text-emerald-400" />
              <span>02. Encrypt Text File (.txt → .pgp)</span>
            </div>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              <span>Load .txt File</span>
              <input
                type="file"
                accept=".txt,.md,.csv,.json,.log,text/plain"
                onChange={handlePlainFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-zinc-400">
              <span>Filename:</span>
              <input
                type="text"
                value={plainFileName}
                onChange={(e) => setPlainFileName(e.target.value)}
                className="w-44 px-2 py-1 font-mono bg-[#0D1211] border border-zinc-800 rounded text-zinc-100"
              />
            </label>
            <span className="font-mono text-zinc-500 tabular-nums">{plainByteCount} bytes</span>
          </div>

          <textarea
            value={plainText}
            onChange={(e) => setPlainText(e.target.value)}
            rows={6}
            placeholder="Type confidential message or load a .txt file from disk..."
            className="w-full p-3 text-xs font-mono bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
          />

          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomRecipient}
                  onChange={(e) => setUseCustomRecipient(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Encrypt for external Android/recipient public key</span>
              </label>

              <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={signOnEncrypt}
                  onChange={(e) => setSignOnEncrypt(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Sign with local key</span>
              </label>
            </div>

            {useCustomRecipient && (
              <textarea
                value={recipientArmoredKey}
                onChange={(e) => setRecipientArmoredKey(e.target.value)}
                rows={3}
                placeholder="Paste -----BEGIN PGP PUBLIC KEY BLOCK----- from your Android device..."
                className="w-full p-2.5 text-[11px] font-mono bg-[#0D1211] border border-zinc-800 rounded text-zinc-200 placeholder:text-zinc-500"
              />
            )}

            {signOnEncrypt && keyring?.passphraseProtected && (
              <input
                type="password"
                value={encryptPassphrase}
                onChange={(e) => setEncryptPassphrase(e.target.value)}
                placeholder="Passphrase to sign with local private key"
                className="w-full px-3 py-1.5 text-xs bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 placeholder:text-zinc-500"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={encrypting}
              onClick={handleEncryptTextFile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded transition-colors cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              {encrypting ? 'Encrypting...' : 'Encrypt Text File'}
            </button>

            {encryptedArmored && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextArtifact(
                      encryptedArmored,
                      `${plainFileName || 'message.txt'}.pgp`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save .pgp
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyValue(encryptedArmored, 'cipher')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  {copiedKeyType === 'cipher' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy PGP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCipherBinary(null);
                    setCipherFileName(`${plainFileName || 'message.txt'}.pgp`);
                    setCipherInput(encryptedArmored);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 rounded cursor-pointer"
                >
                  Send to Decrypt
                </button>
              </>
            )}
          </div>

          {encryptedArmored && (
            <div className="space-y-1.5 pt-1">
              {plainSha256 && (
                <div className="text-[11px] font-mono text-zinc-400 truncate tabular-nums">
                  Plaintext SHA-256: {plainSha256}
                </div>
              )}
              <pre className="p-3 bg-[#0D1211] border border-zinc-800 rounded text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-44">
                <code>{encryptedArmored}</code>
              </pre>
            </div>
          )}
        </div>

        {/* Decrypt Text File */}
        <div className="border border-zinc-800 bg-[#080B0A] rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>03. Decrypt PGP File (.pgp / .asc → .txt)</span>
            </div>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Load .pgp / .asc</span>
              <input
                type="file"
                accept=".pgp,.asc,.gpg,.txt"
                onChange={handleCipherFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            value={cipherInput}
            onChange={(e) => {
              setCipherBinary(null);
              setCipherInput(e.target.value);
            }}
            rows={6}
            placeholder="Paste -----BEGIN PGP MESSAGE----- block or load a .pgp / .asc encrypted file..."
            className="w-full p-3 text-xs font-mono bg-[#0D1211] border border-zinc-800 rounded text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
          />

          {keyring?.passphraseProtected && (
            <input
              type="password"
              value={decryptPassphrase}
              onChange={(e) => setDecryptPassphrase(e.target.value)}
              placeholder="Enter passphrase for private key decryption"
              className="w-full px-3 py-2 text-xs bg-[#0D1211] border border-zinc-800 rounded text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={decrypting}
              onClick={handleDecryptTextFile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-cyan-500/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 rounded transition-colors cursor-pointer disabled:opacity-50"
            >
              <Unlock className="w-3.5 h-3.5" />
              {decrypting ? 'Decrypting...' : 'Decrypt Text File'}
            </button>

            {decryptedOutput && (
              <>
                <button
                  type="button"
                  onClick={() => downloadTextArtifact(decryptedOutput, decryptedFileName)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save {decryptedFileName}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyValue(decryptedOutput, 'plain')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-zinc-700 bg-[#0D1211] hover:border-zinc-500 text-zinc-200 rounded cursor-pointer"
                >
                  {copiedKeyType === 'plain' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy Plaintext
                </button>
              </>
            )}
          </div>

          {decryptedOutput && (
            <div className="space-y-1.5 pt-1">
              {signatureVerdict && (
                <div className="text-[11px] font-mono text-emerald-400">
                  Verification: {signatureVerdict}
                </div>
              )}
              <pre className="p-3 bg-[#0D1211] border border-zinc-800 rounded text-xs font-mono text-zinc-100 whitespace-pre-wrap max-h-44 overflow-y-auto">
                {decryptedOutput}
              </pre>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
