# KeyManager

A cryptographic key management utility implementing envelope encryption for securing sensitive data (PHI/PII) using AES-256-GCM.

## Overview

KeyManager provides a secure two-tier encryption system where:
1. A Master Key (MEK) encrypts Data Encryption Keys (DEKs)
2. Data Encryption Keys encrypt actual sensitive data

This approach follows AWS KMS and industry best practices for key management and data protection.

## Encryption Technique: Envelope Encryption

### What is Envelope Encryption?

Envelope encryption is a practice of encrypting plaintext data with a data key, and then encrypting the data key with a master key. This provides several security benefits:

- **Key Rotation**: Data keys can be rotated without re-encrypting all data
- **Performance**: Only small keys are encrypted with the master key, not large datasets
- **Security**: Master key never touches the actual data directly
- **Compliance**: Meets HIPAA, GDPR, and other regulatory requirements

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     MASTER KEY (MEK)                        │
│              (Environment Variable - 256-bit)               │
│                   Never stored in database                  │
└────────────────────────┬────────────────────────────────────┘
                         │ Encrypts/Decrypts
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              DATA ENCRYPTION KEYS (DEKs)                    │
│         (Stored encrypted in encryption_keys table)         │
│                    32 bytes (256-bit)                       │
└────────────────────────┬────────────────────────────────────┘
                         │ Encrypts/Decrypts
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   SENSITIVE DATA (PHI/PII)                  │
│        (Stored encrypted in application tables with         │
│              ciphertext, iv, tag, key_id)                   │
└─────────────────────────────────────────────────────────────┘
```

## AES-256-GCM Encryption

### Algorithm Details

**AES-256-GCM** (Advanced Encryption Standard with Galois/Counter Mode):
- **Key Size**: 256 bits (32 bytes)
- **IV Size**: 96 bits (12 bytes) - randomly generated per encryption
- **Authentication**: Built-in authentication tag (128 bits)
- **Mode**: GCM provides both confidentiality and authenticity

### Why AES-256-GCM?

1. **Authenticated Encryption**: Detects tampering automatically
2. **NIST Approved**: Meets federal security standards
3. **Performance**: Hardware-accelerated on modern CPUs
4. **Security**: No known practical attacks against properly implemented AES-256-GCM

### Encryption Process Flow

```
1. WRAPPING DATA KEY (wrapKey)
   ┌──────────────┐
   │  Master Key  │ (32 bytes from env)
   └──────┬───────┘
          │
   ┌──────▼───────┐
   │  Data Key    │ (32 bytes random)
   └──────┬───────┘
          │
          ├─► Generate Random IV (12 bytes)
          │
          ├─► AES-256-GCM Encrypt
          │
          └─► Output: { iv, tag, ciphertext }
                      (Base64 encoded JSON)

2. ENCRYPTING DATA (encrypt)
   ┌──────────────┐
   │  Data Key    │ (unwrapped DEK)
   └──────┬───────┘
          │
   ┌──────▼───────┐
   │  Plaintext   │ (sensitive data)
   └──────┬───────┘
          │
          ├─► Generate Random IV (12 bytes)
          │
          ├─► AES-256-GCM Encrypt
          │
          └─► Output: { ciphertext, iv, tag }
                      (All Base64 encoded)
```

### Decryption Process Flow

```
1. UNWRAPPING DATA KEY (unwrapKey)
   ┌──────────────┐
   │  Master Key  │ (from env)
   └──────┬───────┘
          │
   ┌──────▼───────┐
   │ Wrapped DEK  │ (from database)
   └──────┬───────┘
          │
          ├─► Parse JSON { iv, tag, ciphertext }
          │
          ├─► AES-256-GCM Decrypt with Auth Tag
          │
          └─► Output: Data Key (32 bytes)

2. DECRYPTING DATA (decrypt)
   ┌──────────────┐
   │  Data Key    │ (unwrapped)
   └──────┬───────┘
          │
   ┌──────▼───────┐
   │ Ciphertext   │ + IV + Tag
   └──────┬───────┘
          │
          ├─► Verify Auth Tag (prevents tampering)
          │
          ├─► AES-256-GCM Decrypt
          │
          └─► Output: Plaintext (original data)
```

## Initialization

```javascript
import KeyManager from './utils/key-manager.js';
import { EncryptionKey } from './database/models/encryption-key.js';

// Master key from environment variable
const masterKey = process.env.MASTER_KEY; // Base64 encoded 32-byte key

const keyManager = new KeyManager({
    model: EncryptionKey,
    masterKey: masterKey
});

// Initialize and load all DEKs from database
await keyManager.init();
```

## Methods

### wrapKey(masterKeyBuf, dataKeyBuf)

Encrypts a data encryption key using the master key.

**Process:**
1. Generate random 12-byte IV
2. Encrypt DEK with AES-256-GCM using master key
3. Extract authentication tag
4. Return Base64-encoded JSON containing { iv, tag, ciphertext }

**Parameters:**
- `masterKeyBuf` - Buffer containing master key (32 bytes)
- `dataKeyBuf` - Buffer containing data key to wrap (32 bytes)

**Returns:** Base64 string of encrypted key bundle

### unwrapKey(masterKeyBuf, wrappedB64)

Decrypts a wrapped data encryption key.

**Process:**
1. Decode Base64 and parse JSON
2. Extract IV, tag, and ciphertext
3. Decrypt using AES-256-GCM with master key
4. Verify authentication tag
5. Return decrypted DEK

**Parameters:**
- `masterKeyBuf` - Buffer containing master key
- `wrappedB64` - Base64 string of wrapped key

**Returns:** Buffer containing unwrapped data key

### encrypt(dataKeyBuf, plaintextBuf)

Encrypts plaintext data using a data encryption key.

**Process:**
1. Generate random 12-byte IV
2. Encrypt plaintext with AES-256-GCM using DEK
3. Extract authentication tag
4. Return { ciphertext, iv, tag } all Base64 encoded

**Parameters:**
- `dataKeyBuf` - Buffer containing data encryption key
- `plaintextBuf` - Buffer containing plaintext to encrypt

**Returns:** Object with `{ ciphertext, iv, tag }`

### decrypt(dataKeyBuf, ciphertextB64, ivB64, tagB64)

Decrypts ciphertext using a data encryption key.

**Process:**
1. Decode Base64 strings to buffers
2. Create decipher with DEK and IV
3. Set authentication tag for verification
4. Decrypt and verify authenticity
5. Return plaintext string

**Parameters:**
- `dataKeyBuf` - Buffer containing data encryption key
- `ciphertextB64` - Base64 encoded ciphertext
- `ivB64` - Base64 encoded initialization vector
- `tagB64` - Base64 encoded authentication tag

**Returns:** Decrypted plaintext string (or original ciphertext if decryption fails)

### init()

Loads all data encryption keys from database and unwraps them into memory.

**Process:**
1. Fetch all DEKs from encryption_keys table
2. Unwrap each DEK using master key
3. Store in memory Map with metadata
4. If no keys exist, automatically rotate to create first key

**Returns:** KeyManager instance (chainable)

### getActiveKey()

Retrieves the currently active data encryption key.

**Returns:** `{ keyId, key, isActive, createdAt }` or null

### getKeyById(keyId)

Retrieves a specific data encryption key by ID.

**Parameters:**
- `keyId` - UUID of the key

**Returns:** `{ key, isActive, createdAt }` or null

### rotate()

Creates a new data encryption key and marks it as active.

**Process:**
1. Generate new UUID for key ID
2. Generate new random 32-byte DEK
3. Wrap DEK with master key
4. Start database transaction:
   - Deactivate all existing keys
   - Insert new wrapped key as active
5. Update in-memory key cache

**Returns:** `{ ok: true, newKeyId }`

### reload()

Reloads all keys from database (useful after rotation).

**Returns:** KeyManager instance (chainable)

## Complete Usage Example

### Setup

```javascript
// service-container.js
import KeyManager from '../utils/key-manager.js';
import { EncryptionKey } from '../database/models/encryption-key.js';

const keyManager = new KeyManager({
    model: EncryptionKey,
    masterKey: process.env.MASTER_KEY
});

await keyManager.init();

export { keyManager };
```

### Encrypting Data

```javascript
import { keyManager } from '../configs/service-container.js';
import { Patient } from '../database/models/patient.js';

export class PatientService {
    async createPatient(data) {
        // Get active encryption key
        const activeKey = keyManager.getActiveKey();
        
        if (!activeKey) {
            throw new Error('No active encryption key available');
        }

        // Encrypt sensitive fields
        const ssnEncrypted = keyManager.encrypt(
            activeKey.key,
            Buffer.from(data.ssn)
        );
        
        const medicalHistoryEncrypted = keyManager.encrypt(
            activeKey.key,
            Buffer.from(JSON.stringify(data.medicalHistory))
        );

        // Store encrypted data
        const patient = await Patient.create({
            first_name: data.firstName,
            last_name: data.lastName,
            
            // SSN encrypted fields
            ssn_ciphertext: ssnEncrypted.ciphertext,
            ssn_iv: ssnEncrypted.iv,
            ssn_tag: ssnEncrypted.tag,
            ssn_key_id: activeKey.keyId,
            
            // Medical history encrypted fields
            medical_history_ciphertext: medicalHistoryEncrypted.ciphertext,
            medical_history_iv: medicalHistoryEncrypted.iv,
            medical_history_tag: medicalHistoryEncrypted.tag,
            medical_history_key_id: activeKey.keyId
        });

        return patient;
    }
}
```

### Decrypting Data

```javascript
export class PatientService {
    async getPatient(patientId) {
        const patient = await Patient.findByPk(patientId);
        
        if (!patient) {
            throw new Error('Patient not found');
        }

        // Get the key used to encrypt this data
        const ssnKey = keyManager.getKeyById(patient.ssn_key_id);
        const medicalHistoryKey = keyManager.getKeyById(patient.medical_history_key_id);

        // Decrypt sensitive fields
        const ssn = keyManager.decrypt(
            ssnKey.key,
            patient.ssn_ciphertext,
            patient.ssn_iv,
            patient.ssn_tag
        );

        const medicalHistory = JSON.parse(
            keyManager.decrypt(
                medicalHistoryKey.key,
                patient.medical_history_ciphertext,
                patient.medical_history_iv,
                patient.medical_history_tag
            )
        );

        return {
            id: patient.id,
            firstName: patient.first_name,
            lastName: patient.last_name,
            ssn: ssn,
            medicalHistory: medicalHistory
        };
    }
}
```

### Key Rotation

```javascript
export class KeyRotationService {
    async rotateKeys() {
        // Create new active key
        const result = await keyManager.rotate();
        
        console.log(`New key created: ${result.newKeyId}`);
        
        // Reload keys into memory
        await keyManager.reload();
        
        // Note: Existing data remains encrypted with old keys
        // New data will use the new active key
        // Old keys remain available for decrypting existing data
        
        return result;
    }
}
```

## Database Schema

### encryption_keys Table

```sql
CREATE TABLE encryption_keys (
    id INT AUTO_INCREMENT PRIMARY KEY,
    key_id VARCHAR(36) UNIQUE NOT NULL,
    encrypted_key TEXT NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### Application Table Example (patients)

```sql
CREATE TABLE patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    
    -- Encrypted SSN
    ssn_ciphertext TEXT,
    ssn_iv VARCHAR(255),
    ssn_tag VARCHAR(255),
    ssn_key_id VARCHAR(36),
    
    -- Encrypted Medical History
    medical_history_ciphertext TEXT,
    medical_history_iv VARCHAR(255),
    medical_history_tag VARCHAR(255),
    medical_history_key_id VARCHAR(36),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (ssn_key_id) REFERENCES encryption_keys(key_id),
    FOREIGN KEY (medical_history_key_id) REFERENCES encryption_keys(key_id)
);
```

## Sample Data Flow

### Encryption Example

**Input:**
```javascript
const plaintext = "123-45-6789"; // SSN
const activeKey = keyManager.getActiveKey();
// activeKey.key = <Buffer 32 random bytes>
// activeKey.keyId = "550e8400-e29b-41d4-a716-446655440000"
```

**Encryption Process:**
```javascript
const encrypted = keyManager.encrypt(
    activeKey.key,
    Buffer.from(plaintext)
);
```

**Output:**
```javascript
{
    ciphertext: "xK8vN2pQ7mR5sT9wY3zA==",
    iv: "hG4jK8mP2qR5sT9w",
    tag: "nB6vC9xD2eF5gH8jK1mN4pQ7rT0uW3yZ"
}
```

**Stored in Database:**
```javascript
{
    ssn_ciphertext: "xK8vN2pQ7mR5sT9wY3zA==",
    ssn_iv: "hG4jK8mP2qR5sT9w",
    ssn_tag: "nB6vC9xD2eF5gH8jK1mN4pQ7rT0uW3yZ",
    ssn_key_id: "550e8400-e29b-41d4-a716-446655440000"
}
```

### Decryption Example

**Input from Database:**
```javascript
const record = {
    ssn_ciphertext: "xK8vN2pQ7mR5sT9wY3zA==",
    ssn_iv: "hG4jK8mP2qR5sT9w",
    ssn_tag: "nB6vC9xD2eF5gH8jK1mN4pQ7rT0uW3yZ",
    ssn_key_id: "550e8400-e29b-41d4-a716-446655440000"
};
```

**Decryption Process:**
```javascript
const key = keyManager.getKeyById(record.ssn_key_id);
const plaintext = keyManager.decrypt(
    key.key,
    record.ssn_ciphertext,
    record.ssn_iv,
    record.ssn_tag
);
```

**Output:**
```javascript
"123-45-6789" // Original SSN
```

## Security Best Practices

1. **Master Key Management**
   - Store MASTER_KEY in environment variables only
   - Never commit to version control
   - Use AWS Secrets Manager or similar in production
   - Rotate master key annually

2. **Data Key Rotation**
   - Rotate DEKs quarterly or after security incidents
   - Old keys remain available for decrypting existing data
   - New data automatically uses new active key

3. **Authentication Tags**
   - Always verify authentication tags during decryption
   - Prevents tampering and ensures data integrity
   - Failure to verify indicates compromised data

4. **Initialization Vectors**
   - Never reuse IVs with the same key
   - Always generate random IVs (crypto.randomBytes)
   - Store IV alongside ciphertext

5. **Key Storage**
   - DEKs stored encrypted in database
   - DEKs loaded into memory on application start
   - Memory cache cleared on application shutdown

## Compliance

This implementation meets requirements for:
- **HIPAA**: PHI encryption at rest
- **GDPR**: Personal data protection
- **PCI DSS**: Sensitive data encryption
- **NIST**: FIPS 140-2 compliant algorithms

## Generating Master Key

```bash
# Generate 256-bit (32-byte) master key
openssl rand -base64 32

# Example output:
# 8J7K9mN2pQ5rT8uW1xY4zA6bC9dE2fG5hJ8kL1nM4oP7
```

Add to `.env`:
```
MASTER_KEY=8J7K9mN2pQ5rT8uW1xY4zA6bC9dE2fG5hJ8kL1nM4oP7
```

## Performance Considerations

- **In-Memory Cache**: DEKs cached in Map for fast access
- **Batch Operations**: Encrypt multiple fields with same key
- **Lazy Loading**: Keys loaded once at startup
- **Transaction Safety**: Key rotation uses database transactions

## Error Handling

```javascript
try {
    const decrypted = keyManager.decrypt(key, ciphertext, iv, tag);
} catch (error) {
    // Authentication tag verification failed
    // Data may be corrupted or tampered
    console.error('Decryption failed:', error);
}
```

## Notes

- Each encryption operation generates a unique IV
- Authentication tags prevent tampering
- Key rotation does not require re-encrypting existing data
- Multiple DEKs can coexist (for gradual migration)
- Decryption automatically handles different key versions
