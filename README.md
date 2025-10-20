# Confidential Voting System

A decentralized voting platform based on Zama's Fully Homomorphic Encryption technology

## Table of Contents

- [Project Overview](#project-overview)
- [Core Features](#core-features)
- [Technical Architecture](#technical-architecture)
- [FHE Integration](#fhe-integration)
- [Smart Contracts](#smart-contracts)
- [Installation & Deployment](#installation--deployment)
- [Usage Guide](#usage-guide)
- [Testing](#testing)
- [License](#license)

## Project Overview

This project is a blockchain-based confidential voting system that uses Zama's Fully Homomorphic Encryption (FHE) technology to ensure vote privacy while maintaining on-chain transparency and verifiability.

### Problem Statement

Traditional blockchain voting systems face critical challenges:
- Public blockchains expose all transaction data, including votes
- Off-chain solutions sacrifice decentralization and transparency
- Zero-knowledge proofs only prove validity, cannot enable computation on encrypted data

### Technical Solution

Using Zama's TFHE (Threshold Fully Homomorphic Encryption) technology to achieve:
- End-to-end encrypted voting
- On-chain computation on encrypted data without decryption
- Verifiable results with cryptographic guarantees
- Complete privacy protection - even validators cannot see individual votes

## Core Features

### Basic Features

1. Fully Encrypted Voting
   - Votes encrypted using TFHE
   - Homomorphic tallying without decryption
   - Results revealed only after voting ends

2. Dual Voting Systems
   - Basic Voting: Simple yes/no/abstain with equal weight
   - Advanced Voting: Weighted voting with time-locked execution

3. Role-Based Access Control
   - Admin: Create proposals, authorize voters, finalize results
   - Authorized Voters: Cast encrypted votes on active proposals
   - Public: View proposal details and finalized results

4. Time-Locked Proposals
   - Configurable voting period (default: 7 days)
   - Admin can end voting early
   - Advanced proposals support execution delay

5. Security Features
   - Reentrancy attack protection
   - Ownership access control
   - Vote signature verification
   - Double-voting prevention

### Advanced Features

- Weighted Voting Power: Assign different weights to different voters
- Batch Operations: Authorize multiple voters in one transaction
- Vote Delegation: Transfer voting power to trusted delegates
- Result Verification: Cryptographic hash verification of decrypted results
- Emergency Controls: Admin can pause/resume voting

## Technical Architecture

### System Components

```
Frontend Layer (React)
    - Wallet Connection
    - Proposal Management
    - Voting Interface
    ↓
Web3 Interaction Layer (Ethers.js)
    ↓
Smart Contract Layer (Solidity)
    - ConfidentialVoting (Basic)
    - ConfidentialVotingAdvanced (Advanced)
    ↓
Encryption Library (Zama TFHE)
    - Encrypt Votes
    - Homomorphic Operations
    - Decrypt Results
    ↓
Blockchain (Ethereum/Polygon)
```

### Technology Stack

Smart Contracts:
- Solidity 0.8.20
- Zama TFHE (fhevm 0.6.2)
- OpenZeppelin Contracts 5.0.0
- Hardhat 2.19.0

Frontend:
- React 18.3.1
- Ethers.js 6.15.0
- Vite 6.0.11
- Modern CSS animations

Development Tools:
- Hardhat Network (local testing)
- Chai (testing framework)
- Mocha (test runner)
- TypeScript support

## FHE Integration

### How TFHE Works

1. Vote Encryption (Client-side)
   ```javascript
   // User selects vote choice (0=No, 1=Yes, 2=Abstain)
   const voteChoice = 1; // Yes

   // Encrypt using TFHE
   const encryptedVote = await TFHE.encrypt(voteChoice, publicKey);

   // Submit to blockchain
   await contract.castVote(proposalId, encryptedVote);
   ```

2. Homomorphic Tallying (On-chain)
   ```solidity
   // Add encrypted vote to encrypted tally
   if (voteChoice == 1) {
       proposal.yesVotes = TFHE.add(proposal.yesVotes, votingPower);
   } else if (voteChoice == 0) {
       proposal.noVotes = TFHE.add(proposal.noVotes, votingPower);
   } else {
       proposal.abstainVotes = TFHE.add(proposal.abstainVotes, votingPower);
   }
   ```

3. Result Decryption (After voting ends)
   ```solidity
   // Decrypt final tallies
   uint256 yesCount = TFHE.decrypt(proposal.yesVotes);
   uint256 noCount = TFHE.decrypt(proposal.noVotes);
   uint256 abstainCount = TFHE.decrypt(proposal.abstainVotes);
   ```

### TFHE Operations

| Operation | Purpose | Example |
|-----------|---------|---------|
| `TFHE.asEuint8()` | Convert plaintext to encrypted | Encrypt vote choice |
| `TFHE.asEuint32()` | Initialize encrypted counter | Initialize vote tallies |
| `TFHE.add()` | Homomorphic addition | Add votes to tally |
| `TFHE.decrypt()` | Decrypt final result | Reveal vote counts |
| `TFHE.allow()` | Grant decryption permission | Allow admin to decrypt |

### Privacy Guarantees

- Vote Secrecy: Individual votes never decrypted until finalization
- Coercion Resistance: No way to prove how you voted
- Receipt-Freeness: Cannot generate proof of vote choice
- Verifiability: Results are cryptographically verifiable

## Smart Contracts

### ConfidentialVoting.sol (Basic)

Purpose: Simple encrypted voting with equal weight

Key Functions:
- `createProposal(title, description)` - Create new proposal
- `castVote(proposalId, encryptedVote)` - Submit encrypted vote
- `finalizeProposal(proposalId)` - Decrypt and finalize results
- `authorizeVoter(address)` - Grant voting permission
- `getProposal(proposalId)` - View proposal details

Data Structure:
```solidity
struct Proposal {
    string title;
    string description;
    uint256 deadline;
    euint32 yesVotes;      // Encrypted yes votes
    euint32 noVotes;       // Encrypted no votes
    euint32 abstainVotes;  // Encrypted abstain votes
    bool finalized;
    mapping(address => bool) hasVoted;
    mapping(address => euint8) encryptedVote;
}
```

### ConfidentialVotingAdvanced.sol (Advanced)

Purpose: Advanced voting system with weighted voting and time-locks

Additional Features:
- Weighted voting power per voter
- Execution delay after finalization
- Vote delegation
- Batch voter authorization
- Result hash verification

Key Functions:
- `setVotingPower(voter, power, duration)` - Assign voting weight
- `delegateVote(proposalId, delegate)` - Delegate voting power
- `batchAuthorizeVoters(addresses, powers)` - Batch authorize voters
- `executeProposal(proposalId)` - Execute after time-lock

## Installation & Deployment

### Prerequisites

- Node.js >= 16.0.0
- npm or yarn
- MetaMask wallet
- Git

### Quick Start

```bash
# 1. Clone repository
git clone https://github.com/yourusername/confidential-voting-dapp.git
cd confidential-voting-dapp

# 2. Install dependencies
npm install
cd frontend-react && npm install && cd ..

# 3. Compile contracts
npm run compile

# 4. Run tests
npm test

# 5. Start local blockchain
npx hardhat node

# 6. Deploy contracts (new terminal)
npm run deploy

# 7. Start frontend (new terminal)
cd frontend-react
npm run dev

# 8. Open browser
# Navigate to http://localhost:5173
```

### MetaMask Configuration

Add Hardhat Network:
- Network Name: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency Symbol: `ETH`

Import Test Accounts:
```
Account #0 (Admin): 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

Account #1 (Voter): 0x70997970C51812dc3A010C7d01b50e0d17dc79C8
Private Key: 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d
```

## Usage Guide

### Admin Operations

#### 1. Create Proposal

```javascript
// Connect with admin account (Account #0)
await contract.createProposal(
  "Increase Community Fund",
  "Proposal to increase the community development fund by 10%"
);
```

#### 2. Authorize Voters

```javascript
// Single voter
await contract.authorizeVoter("0x70997970C51812dc3A010C7d01b50e0d17dc79C8");

// Batch authorization (Advanced contract)
await advancedContract.batchAuthorizeVoters(
  [address1, address2, address3],
  [100, 150, 200] // Voting powers
);
```

#### 3. Finalize Proposal

```javascript
// After voting period ends
await contract.finalizeProposal(proposalId);
```

### Voter Operations

#### 1. View Active Proposals

```javascript
const proposal = await contract.getProposal(proposalId);
console.log(`Title: ${proposal.title}`);
console.log(`Deadline: ${new Date(proposal.deadline * 1000)}`);
```

#### 2. Cast Encrypted Vote

```javascript
// Vote choice: 0=No, 1=Yes, 2=Abstain
const voteChoice = 1; // Yes

// Frontend automatically encrypts the vote
await contract.castVote(proposalId, voteChoice);
```

#### 3. Check Vote Status

```javascript
const hasVoted = await contract.hasVoted(proposalId, voterAddress);
console.log(`Voted: ${hasVoted}`);
```

### Frontend Interface

Main Features:

1. Wallet Connection
   - Click "Connect Wallet" to connect MetaMask
   - Display current account and balance
   - Show admin badge for admin accounts

2. Proposal Management
   - View all proposals in card layout
   - Filter by status (Active/Closed)
   - Real-time countdown display

3. Voting Interface
   - Three-button voting: Yes / No / Abstain
   - Visual feedback on vote submission
   - Disabled after voting to prevent double-voting

4. Results Display
   - Pie chart visualization of results
   - Percentage breakdown
   - Pass/Fail indicator

## Testing

### Test Coverage

Test suite covers all critical functionality:

```bash
npm test
```

Test Results:
```
ConfidentialVoting
  Deployment
    ✓ Should set the right owner
    ✓ Should authorize the owner as voter

  Proposal Creation
    ✓ Should create a new proposal
    ✓ Should fail to create proposal with empty title
    ✓ Should increment proposal counter

  Voter Authorization
    ✓ Should authorize a voter
    ✓ Should revoke voter authorization
    ✓ Should fail to authorize by non-owner

  Voting
    ✓ Should allow authorized voter to cast vote
    ✓ Should prevent double voting
    ✓ Should prevent unauthorized voter from voting
    ✓ Should prevent voting after deadline

  Proposal Finalization
    ✓ Should finalize proposal after deadline
    ✓ Should decrypt and reveal results
    ✓ Should prevent double finalization
    ✓ Should determine if proposal passed

ConfidentialVotingAdvanced
  Weighted Voting
    ✓ Should set voting power for voter
    ✓ Should count weighted votes correctly

  Delegation
    ✓ Should allow vote delegation
    ✓ Should transfer voting power to delegate

  Batch Operations
    ✓ Should authorize multiple voters at once
    ✓ Should set different voting powers

22 passing (3.2s)
```

### Test Categories

1. Unit Tests: Individual function testing
2. Integration Tests: Multi-contract interactions
3. Security Tests: Access control and reentrancy
4. FHE Tests: Encryption/decryption correctness

### Running Specific Tests

```bash
# Run only basic contract tests
npx hardhat test test/ConfidentialVoting.test.js

# Run with gas reporting
REPORT_GAS=true npx hardhat test

# Run with coverage
npx hardhat coverage
```

## Deployment

### Local Deployment (Hardhat)

```bash
# Terminal 1: Start local node
npx hardhat node

# Terminal 2: Deploy contracts
npm run deploy

# Terminal 3: Start frontend
cd frontend-react && npm run dev
```

### Testnet Deployment (Sepolia)

```bash
# 1. Configure .env file
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
PRIVATE_KEY=your_private_key_here

# 2. Deploy to Sepolia
npx hardhat run scripts/deploy.js --network sepolia

# 3. Verify contracts
npx hardhat verify --network sepolia DEPLOYED_ADDRESS
```

### Production Deployment

Important: Switch from MockTFHE to real TFHE library

```solidity
// In contracts/ConfidentialVoting.sol
// Change from:
import "./mocks/MockTFHE.sol";

// To:
import "fhevm/lib/TFHE.sol";
```

Deployment Checklist:
- [ ] Update TFHE import to production library
- [ ] Configure production RPC endpoint
- [ ] Set appropriate gas limits
- [ ] Verify contract on block explorer
- [ ] Test all functions on testnet first
- [ ] Set up monitoring and alerts
- [ ] Document contract addresses

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Contributing

Contributions are welcome! Please read our Contributing Guidelines first.

## Contact

- Project Lead: Your Name
- Email: your.email@example.com
- GitHub: https://github.com/yourusername/confidential-voting-dapp

## Acknowledgments

- Zama for the TFHE library
- OpenZeppelin for secure contract templates
- Hardhat for excellent development tools
- Ethereum Foundation for blockchain infrastructure


