import React, { useState } from 'react';
import { ethers } from 'ethers';
import { Keypair } from '@solana/web3.js';
import { AlertCircle, Lock, Eye, EyeOff, Download, Upload, Copy, Check } from 'lucide-react';

const EncryptedWalletGenerator = () => {
  const [step, setStep] = useState('generate'); // generate, created, restore
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Wallet data
  const [mnemonic, setMnemonic] = useState('');
  const [evmAddress, setEvmAddress] = useState('');
  const [solanaAddress, setSolanaAddress] = useState('');
  const [encryptedData, setEncryptedData] = useState('');
  const [showMnemonic, setShowMnemonic] = useState(false);
  const [copied, setCopied] = useState({ mnemonic: false, evm: false, sol: false });
  
  // Restore
  const [restoreFile, setRestoreFile] = useState(null);
  const [restorePassword, setRestorePassword] = useState('');

  // Derivation path untuk Solana dari mnemonic
  const deriveSolanaKeypair = async (mnemonic) => {
    const seed = await ethers.Mnemonic.fromPhrase(mnemonic).computeSeed();
    const seedHex = ethers.hexlify(seed);
    
    // Simple derivation untuk Solana (m/44'/501'/0'/0')
    const hash = ethers.keccak256(seedHex + "m/44'/501'/0'/0'");
    const derivedSeed = ethers.getBytes(hash).slice(0, 32);
    
    return Keypair.fromSeed(derivedSeed);
  };

  const generateWallet = async () => {
    setError('');
    
    if (password.length < 8) {
      setError('Password minimal 8 karakter');
      return;
    }
    
    if (password !== confirmPassword) {
      setError('Password tidak cocok');
      return;
    }
    
    setLoading(true);
    
    try {
      // 1. Generate mnemonic (12 kata)
      const wallet = ethers.Wallet.createRandom();
      const mnemonicPhrase = wallet.mnemonic.phrase;
      
      // 2. Generate EVM wallet
      const evmWallet = ethers.HDNodeWallet.fromPhrase(mnemonicPhrase);
      
      // 3. Generate Solana wallet dari mnemonic yang sama
      const solanaKeypair = await deriveSolanaKeypair(mnemonicPhrase);
      
      // 4. Enkripsi mnemonic dengan password
      const encrypted = await evmWallet.encrypt(password, {
        scrypt: {
          N: 131072 // High security
        }
      });
      
      // Set state
      setMnemonic(mnemonicPhrase);
      setEvmAddress(evmWallet.address);
      setSolanaAddress(solanaKeypair.publicKey.toBase58());
      setEncryptedData(encrypted);
      setStep('created');
      
    } catch (err) {
      setError('Gagal membuat wallet: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadEncryptedWallet = () => {
    const walletData = {
      version: 1,
      encrypted: encryptedData,
      evmAddress: evmAddress,
      solanaAddress: solanaAddress,
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(walletData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wallet-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target.result);
          setRestoreFile(data);
          setError('');
        } catch (err) {
          setError('File tidak valid');
        }
      };
      reader.readAsText(file);
    }
  };

  const restoreWallet = async () => {
    setError('');
    
    if (!restoreFile) {
      setError('Pilih file wallet terlebih dahulu');
      return;
    }
    
    if (!restorePassword) {
      setError('Masukkan password');
      return;
    }
    
    setLoading(true);
    
    try {
      // Decrypt mnemonic
      const decryptedWallet = await ethers.Wallet.fromEncryptedJson(
        restoreFile.encrypted,
        restorePassword
      );
      
      const mnemonicPhrase = decryptedWallet.mnemonic.phrase;
      
      // Regenerate wallets
      const evmWallet = ethers.HDNodeWallet.fromPhrase(mnemonicPhrase);
      const solanaKeypair = await deriveSolanaKeypair(mnemonicPhrase);
      
      // Verify addresses match
      if (evmWallet.address !== restoreFile.evmAddress) {
        throw new Error('Address EVM tidak cocok');
      }
      
      if (solanaKeypair.publicKey.toBase58() !== restoreFile.solanaAddress) {
        throw new Error('Address Solana tidak cocok');
      }
      
      // Set restored data
      setMnemonic(mnemonicPhrase);
      setEvmAddress(evmWallet.address);
      setSolanaAddress(solanaKeypair.publicKey.toBase58());
      setEncryptedData(restoreFile.encrypted);
      setStep('created');
      
    } catch (err) {
      setError('Gagal restore wallet: ' + (err.message.includes('password') ? 'Password salah' : err.message));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text);
    setCopied({ ...copied, [type]: true });
    setTimeout(() => setCopied({ ...copied, [type]: false }), 2000);
  };

  const reset = () => {
    setStep('generate');
    setPassword('');
    setConfirmPassword('');
    setRestorePassword('');
    setMnemonic('');
    setEvmAddress('');
    setSolanaAddress('');
    setEncryptedData('');
    setRestoreFile(null);
    setError('');
    setShowMnemonic(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-8 border border-white/20">
          <div className="flex items-center gap-3 mb-6">
            <Lock className="w-8 h-8 text-purple-400" />
            <h1 className="text-3xl font-bold text-white">Encrypted Multi-Chain Wallet</h1>
          </div>
          
          {/* Tab Navigation */}
          {step === 'generate' && (
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setStep('generate')}
                className="flex-1 py-2 px-4 bg-purple-600 text-white rounded-lg font-medium"
              >
                Generate Baru
              </button>
              <button
                onClick={() => setStep('restore')}
                className="flex-1 py-2 px-4 bg-white/10 text-white rounded-lg font-medium hover:bg-white/20"
              >
                Restore Wallet
              </button>
            </div>
          )}
          
          {step === 'restore' && (
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setStep('generate')}
                className="flex-1 py-2 px-4 bg-white/10 text-white rounded-lg font-medium hover:bg-white/20"
              >
                Generate Baru
              </button>
              <button
                onClick={() => setStep('restore')}
                className="flex-1 py-2 px-4 bg-purple-600 text-white rounded-lg font-medium"
              >
                Restore Wallet
              </button>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-red-200 text-sm">{error}</p>
            </div>
          )}

          {/* Generate New Wallet */}
          {step === 'generate' && (
            <div className="space-y-4">
              <div>
                <label className="block text-white font-medium mb-2">Password Enkripsi</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 bg-white/10 border border-white/30 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-purple-400"
                    placeholder="Minimal 8 karakter"
                  />
                  <button
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              
              <div>
                <label className="block text-white font-medium mb-2">Konfirmasi Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-white/10 border border-white/30 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-purple-400"
                  placeholder="Ulangi password"
                />
              </div>
              
              <button
                onClick={generateWallet}
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-bold hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Generating...' : 'Generate Encrypted Wallet'}
              </button>
              
              <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg p-4">
                <p className="text-yellow-200 text-sm">
                  <strong>PENTING:</strong> Simpan password dengan aman! Password tidak bisa di-recover jika hilang.
                </p>
              </div>
            </div>
          )}

          {/* Restore Wallet */}
          {step === 'restore' && (
            <div className="space-y-4">
              <div>
                <label className="block text-white font-medium mb-2">Upload File Wallet</label>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="w-full px-4 py-3 bg-white/10 border border-white/30 rounded-lg text-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-purple-600 file:text-white file:cursor-pointer hover:file:bg-purple-700"
                />
              </div>
              
              {restoreFile && (
                <div className="bg-white/10 rounded-lg p-4 space-y-2">
                  <p className="text-white text-sm"><strong>EVM:</strong> {restoreFile.evmAddress}</p>
                  <p className="text-white text-sm"><strong>Solana:</strong> {restoreFile.solanaAddress}</p>
                </div>
              )}
              
              <div>
                <label className="block text-white font-medium mb-2">Password</label>
                <input
                  type="password"
                  value={restorePassword}
                  onChange={(e) => setRestorePassword(e.target.value)}
                  className="w-full px-4 py-3 bg-white/10 border border-white/30 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-purple-400"
                  placeholder="Masukkan password wallet"
                />
              </div>
              
              <button
                onClick={restoreWallet}
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-bold hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Restoring...' : 'Restore Wallet'}
              </button>
            </div>
          )}

          {/* Created Wallet Display */}
          {step === 'created' && (
            <div className="space-y-6">
              <div className="bg-green-500/20 border border-green-500/50 rounded-lg p-4">
                <p className="text-green-200 font-medium">✓ Wallet berhasil dibuat & terenkripsi!</p>
              </div>
              
              {/* Mnemonic */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-white font-bold">Recovery Phrase (Mnemonic)</label>
                  <button
                    onClick={() => setShowMnemonic(!showMnemonic)}
                    className="text-purple-400 text-sm hover:text-purple-300"
                  >
                    {showMnemonic ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                </div>
                <div className="relative">
                  <div className="bg-white/10 border border-white/30 rounded-lg p-4">
                    <p className="text-white font-mono text-sm">
                      {showMnemonic ? mnemonic : '••••••••••••••••••••••••••••••••••••••'}
                    </p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(mnemonic, 'mnemonic')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                  >
                    {copied.mnemonic ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-yellow-300 text-xs mt-2">
                  ⚠️ Simpan ini dengan aman! Siapa pun yang punya phrase ini bisa akses wallet Anda.
                </p>
              </div>
              
              {/* EVM Address */}
              <div>
                <label className="block text-white font-bold mb-2">EVM Address (Ethereum, BSC, Polygon, dll)</label>
                <div className="relative">
                  <div className="bg-white/10 border border-white/30 rounded-lg p-4">
                    <p className="text-white font-mono text-sm break-all">{evmAddress}</p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(evmAddress, 'evm')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                  >
                    {copied.evm ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              
              {/* Solana Address */}
              <div>
                <label className="block text-white font-bold mb-2">Solana Address</label>
                <div className="relative">
                  <div className="bg-white/10 border border-white/30 rounded-lg p-4">
                    <p className="text-white font-mono text-sm break-all">{solanaAddress}</p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(solanaAddress, 'sol')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                  >
                    {copied.sol ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              
              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={downloadEncryptedWallet}
                  className="flex-1 py-3 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700 flex items-center justify-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Download Encrypted Wallet
                </button>
                <button
                  onClick={reset}
                  className="px-6 py-3 bg-white/10 text-white rounded-lg font-bold hover:bg-white/20"
                >
                  Reset
                </button>
              </div>
              
              <div className="bg-blue-500/20 border border-blue-500/50 rounded-lg p-4 space-y-2">
                <p className="text-blue-200 text-sm font-bold">ℹ️ Catatan Penting:</p>
                <ul className="text-blue-200 text-sm space-y-1 list-disc list-inside">
                  <li>File encrypted wallet berisi mnemonic terenkripsi dengan password Anda</li>
                  <li>Kedua address (EVM & Solana) berasal dari 1 mnemonic yang sama</li>
                  <li>Backup file encrypted wallet + password di tempat yang aman</li>
                  <li>JANGAN share mnemonic phrase ke siapa pun!</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EncryptedWalletGenerator;
