# 🌍 Decentralized Healthcare Data Sharing for Cross-Border Reciprocity

Welcome to a revolutionary Web3 platform for secure, patient-controlled healthcare data sharing across borders, built on the Stacks blockchain using Clarity smart contracts. This project enables seamless healthcare reciprocity by allowing patients to share encrypted medical records with verified providers globally, ensuring privacy, security, and trust.

## ✨ Features

- 🔐 **Encrypted Data Storage**: Store medical records securely on IPFS with hashes registered on-chain.
- 🛂 **Patient Consent Management**: Patients grant/revoke access to providers via smart contracts.
- ✅ **Provider Verification**: Only verified healthcare providers can access patient data.
- 📜 **Immutable Access Logs**: Track all data access for transparency and compliance.
- 🌐 **Cross-Border Interoperability**: Enable providers in different countries to access verified patient records.
- 🔄 **Data Update Control**: Patients can update records while maintaining a versioned history.
- 🚫 **Revoke Access**: Patients can instantly revoke provider access to their data.
- 🔍 **Data Provenance**: Verify the authenticity and origin of medical records.

## 🛠 How It Works

### For Patients
1. **Register Records**: Upload encrypted medical records to IPFS and register their hash, title, and metadata on the blockchain using the `PatientRegistry` contract.
2. **Manage Consent**: Use the `ConsentManager` contract to grant or revoke access to specific providers.
3. **Update Records**: Add new records or update existing ones via the `RecordUpdater` contract, maintaining a version history.
4. **Monitor Access**: View access logs via the `AccessLogger` contract to track who accessed your data.

### For Healthcare Providers
1. **Get Verified**: Register as a provider using the `ProviderRegistry` contract, submitting credentials for verification.
2. **Request Access**: Use the `AccessRequest` contract to request patient data access.
3. **View Records**: Access decrypted records (with patient consent) via the `DataAccess` contract.
4. **Verify Data**: Confirm record authenticity using the `DataVerifier` contract.

### For Administrators
- **Verify Providers**: Approve or reject provider registrations via the `ProviderVerifier` contract.
- **Monitor System**: Ensure compliance and audit logs for all interactions.

## 📁 Smart Contracts

The platform uses 8 Clarity smart contracts to manage the system:

1. **PatientRegistry**: Registers patients and their encrypted medical record hashes.
2. **ProviderRegistry**: Manages healthcare provider registration and credentials.
3. **ProviderVerifier**: Handles provider verification by authorized administrators.
4. **ConsentManager**: Manages patient consent for data access by providers.
5. **DataAccess**: Facilitates secure access to patient records for authorized providers.
6. **RecordUpdater**: Allows patients to update records while preserving version history.
7. **AccessLogger**: Logs all data access events for transparency.
8. **DataVerifier**: Verifies the authenticity and integrity of medical records.

## 🚀 Getting Started

### Prerequisites
- Stacks blockchain environment (testnet or mainnet).
- Clarity development tools (e.g., Clarinet).
- IPFS node for off-chain storage.
- Wallet with STX tokens for transaction fees.

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/your-repo/healthcare-reciprocity.git
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Deploy contracts using Clarinet:
   ```bash
   clarinet deploy
   ```

### Usage
- **Patients**: Register via the front-end UI, upload encrypted records to IPFS, and manage consents.
- **Providers**: Submit credentials for verification, request access, and retrieve patient data.
- **Administrators**: Approve provider registrations and monitor logs.

## 🧪 Example Workflow
1. A patient uploads an encrypted medical record to IPFS and registers it with `PatientRegistry`.
2. A provider in another country requests access via `AccessRequest`.
3. The patient grants consent using `ConsentManager`.
4. The provider accesses the record via `DataAccess` and verifies its integrity with `DataVerifier`.
5. All actions are logged in `AccessLogger` for auditing.
