const fs = require('fs');
const path = require('path');

console.log('📦 Copying contract artifacts to frontend...\n');

// Source and destination paths
const artifactsDir = path.join(__dirname, '../artifacts/contracts');
const frontendContractsDir = path.join(__dirname, '../frontend-react/src/contracts');

// Ensure frontend contracts directory exists
if (!fs.existsSync(frontendContractsDir)) {
  fs.mkdirSync(frontendContractsDir, { recursive: true });
}

// Copy ConfidentialVoting.json
const basicContractSource = path.join(artifactsDir, 'ConfidentialVoting.sol/ConfidentialVoting.json');
const basicContractDest = path.join(frontendContractsDir, 'ConfidentialVoting.json');

if (fs.existsSync(basicContractSource)) {
  fs.copyFileSync(basicContractSource, basicContractDest);
  console.log('✅ Copied ConfidentialVoting.json');
} else {
  console.error('❌ ConfidentialVoting.json not found in artifacts');
}

// Copy ConfidentialVotingAdvanced.json
const advancedContractSource = path.join(artifactsDir, 'ConfidentialVotingAdvanced.sol/ConfidentialVotingAdvanced.json');
const advancedContractDest = path.join(frontendContractsDir, 'ConfidentialVotingAdvanced.json');

if (fs.existsSync(advancedContractSource)) {
  fs.copyFileSync(advancedContractSource, advancedContractDest);
  console.log('✅ Copied ConfidentialVotingAdvanced.json');
} else {
  console.error('❌ ConfidentialVotingAdvanced.json not found in artifacts');
}

// Copy deployment-info.json
const deploymentInfoSource = path.join(__dirname, '../deployment-info.json');
const deploymentInfoDest = path.join(frontendContractsDir, 'deployment-info.json');

if (fs.existsSync(deploymentInfoSource)) {
  fs.copyFileSync(deploymentInfoSource, deploymentInfoDest);
  console.log('✅ Copied deployment-info.json');
  
  // Display deployment info
  const deploymentInfo = JSON.parse(fs.readFileSync(deploymentInfoSource, 'utf8'));
  console.log('\n📋 Deployment Info:');
  console.log(`   Network: ${deploymentInfo.network}`);
  console.log(`   Basic Contract: ${deploymentInfo.contracts.ConfidentialVoting}`);
  console.log(`   Advanced Contract: ${deploymentInfo.contracts.ConfidentialVotingAdvanced}`);
  console.log(`   Block Number: ${deploymentInfo.blockNumber}`);
} else {
  console.error('❌ deployment-info.json not found');
}

console.log('\n✨ Contract artifacts copied successfully!');
console.log('💡 Please refresh your browser to load the new contract addresses.');

