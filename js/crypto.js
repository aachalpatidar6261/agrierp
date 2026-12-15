/* ==========================================================================
   Kisan Khata (FarmLedger) — Zero-Knowledge Client-Side Encryption (Web Crypto)
   PBKDF2-SHA256 (210,000 iterations) + AES-256-GCM authenticated encryption.
   All sensitive farm income, expenses, crops, and buyer names are encrypted
   on-device before leaving the browser/mobile device.
   ========================================================================== */
(function (global) {
  'use strict';

  const KK = (global.KisanKhata = global.KisanKhata || {});

  const KDF_ALGO = 'PBKDF2-SHA256';
  const KDF_ITERATIONS = 210000;
  const CIPHER_ALGO = 'AES-256-GCM';
  const SCHEMA_VERSION = 2;

  function assertCryptoAvailable() {
    if (!global.crypto || !global.crypto.subtle) {
      throw new Error(
        'Web Crypto API requires a secure context (HTTPS or localhost). Serve the app locally via HTTP/HTTPS to run AES-256-GCM encryption.'
      );
    }
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return global.btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = global.atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async function sha256Hex(bytes) {
    const digest = await global.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function deriveAesKey(passphrase, saltBytes, iterations = KDF_ITERATIONS) {
    const enc = new TextEncoder();
    const keyMaterial = await global.crypto.subtle.importKey(
      'raw',
      enc.encode(passphrase),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    return global.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptJsonWithKey(aesKey, payloadObj, aadText) {
    const enc = new TextEncoder();
    const iv = global.crypto.getRandomValues(new Uint8Array(12));
    const plaintextBytes = enc.encode(JSON.stringify(payloadObj));
    const aadBytes = enc.encode(aadText);

    const cipherBuf = await global.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: aadBytes
      },
      aesKey,
      plaintextBytes
    );

    return {
      iv_b64: bytesToBase64(iv),
      ciphertext_b64: bytesToBase64(new Uint8Array(cipherBuf)),
      plaintextBytes
    };
  }

  const cryptoEngine = {
    KDF_ALGO,
    KDF_ITERATIONS,
    CIPHER_ALGO,
    SCHEMA_VERSION,

    isSupported() {
      return Boolean(global.crypto && global.crypto.subtle);
    },

    async encryptVault(stateSnapshot, passphrase, deviceId) {
      assertCryptoAvailable();
      if (!passphrase || passphrase.length < 6) {
        throw new Error('Please enter a secret backup passphrase (at least 6 characters).');
      }

      const salt = global.crypto.getRandomValues(new Uint8Array(16));
      const aesKey = await deriveAesKey(passphrase, salt, KDF_ITERATIONS);
      const aadText = `${deviceId}|v${SCHEMA_VERSION}`;

      // 1. Encrypt full vault snapshot
      const vaultPayload = {
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        deviceId,
        farmerName: stateSnapshot.farmerName,
        totalLandBigha: stateSnapshot.totalLandBigha,
        store: stateSnapshot.store,
        crops: stateSnapshot.crops,
        transactions: stateSnapshot.transactions
      };

      const mainEnc = await encryptJsonWithKey(aesKey, vaultPayload, aadText);
      const payloadSha256 = await sha256Hex(mainEnc.plaintextBytes);

      // 2. Also encrypt individual normalized records for row-level Postgres table
      const encryptedRecords = [];

      const metaEnc = await encryptJsonWithKey(
        aesKey,
        {
          farmerName: stateSnapshot.farmerName,
          totalLandBigha: stateSnapshot.totalLandBigha
        },
        aadText
      );
      encryptedRecords.push({
        record_id: 'meta_profile',
        record_kind: 'meta',
        iv_b64: metaEnc.iv_b64,
        ciphertext_b64: metaEnc.ciphertext_b64,
        deleted: false
      });

      for (const item of Object.values(stateSnapshot.store || {})) {
        const encItem = await encryptJsonWithKey(aesKey, item, aadText);
        encryptedRecords.push({
          record_id: `store_${item.name}`,
          record_kind: 'store_item',
          iv_b64: encItem.iv_b64,
          ciphertext_b64: encItem.ciphertext_b64,
          deleted: false
        });
      }

      for (const crop of stateSnapshot.crops || []) {
        const encCrop = await encryptJsonWithKey(aesKey, crop, aadText);
        encryptedRecords.push({
          record_id: crop.id,
          record_kind: 'crop',
          iv_b64: encCrop.iv_b64,
          ciphertext_b64: encCrop.ciphertext_b64,
          deleted: false
        });
      }

      for (const tx of stateSnapshot.transactions || []) {
        const encTx = await encryptJsonWithKey(aesKey, tx, aadText);
        encryptedRecords.push({
          record_id: tx.id,
          record_kind: 'transaction',
          iv_b64: encTx.iv_b64,
          ciphertext_b64: encTx.ciphertext_b64,
          deleted: false
        });
      }

      return {
        device_id: deviceId,
        schema_version: SCHEMA_VERSION,
        kdf_algo: KDF_ALGO,
        kdf_iterations: KDF_ITERATIONS,
        salt_b64: bytesToBase64(salt),
        cipher_algo: CIPHER_ALGO,
        iv_b64: mainEnc.iv_b64,
        ciphertext_b64: mainEnc.ciphertext_b64,
        payload_sha256: payloadSha256,
        records: encryptedRecords
      };
    },

    async decryptVault(envelope, passphrase) {
      assertCryptoAvailable();
      if (!passphrase) {
        throw new Error('Enter your secret backup passphrase to decrypt.');
      }
      if (!envelope || !envelope.salt_b64 || !envelope.iv_b64 || !envelope.ciphertext_b64) {
        throw new Error('Invalid encrypted vault payload.');
      }

      const salt = base64ToBytes(envelope.salt_b64);
      const iv = base64ToBytes(envelope.iv_b64);
      const ciphertext = base64ToBytes(envelope.ciphertext_b64);
      const iterations = envelope.kdf_iterations || KDF_ITERATIONS;
      const aadText = `${envelope.device_id}|v${envelope.schema_version || SCHEMA_VERSION}`;

      const aesKey = await deriveAesKey(passphrase, salt, iterations);

      let plainBuf;
      try {
        plainBuf = await global.crypto.subtle.decrypt(
          {
            name: 'AES-GCM',
            iv,
            additionalData: new TextEncoder().encode(aadText)
          },
          aesKey,
          ciphertext
        );
      } catch (_) {
        throw new Error('Decryption failed: wrong passphrase or tampered vault.');
      }

      const plainBytes = new Uint8Array(plainBuf);
      if (envelope.payload_sha256) {
        const computed = await sha256Hex(plainBytes);
        if (computed !== envelope.payload_sha256) {
          throw new Error('Vault integrity checksum mismatch.');
        }
      }

      const jsonText = new TextDecoder().decode(plainBytes);
      return JSON.parse(jsonText);
    }
  };

  KK.crypto = cryptoEngine;
})(window);
