const hre = require("hardhat");

async function main() {
  console.log("🚀 Deploying Confidential Voting Contracts...");
  
  // Get the contract factories
  const ConfidentialVoting = await hre.ethers.getContractFactory("ConfidentialVoting");
  const ConfidentialVotingAdvanced = await hre.ethers.getContractFactory("ConfidentialVotingAdvanced");
  
  // Deploy the basic confidential voting contract
  console.log("📋 Deploying ConfidentialVoting...");
  const confidentialVoting = await ConfidentialVoting.deploy({ gasLimit: 3000000 });
  await confidentialVoting.waitForDeployment();
  console.log(`✅ ConfidentialVoting deployed to: ${await confidentialVoting.getAddress()}`);
  
  // Deploy the advanced confidential voting contract
  console.log("📋 Deploying ConfidentialVotingAdvanced...");
  const confidentialVotingAdvanced = await ConfidentialVotingAdvanced.deploy({ gasLimit: 4000000 });
  await confidentialVotingAdvanced.waitForDeployment();
  console.log(`✅ ConfidentialVotingAdvanced deployed to: ${await confidentialVotingAdvanced.getAddress()}`);

  // Sample proposals creation is now disabled - users can create their own proposals
  console.log("📝 Skipping sample proposal creation (users will create their own)");
  
  // Authorize some test voters
  console.log("👥 Authorizing test voters...");
  const [owner, voter1, voter2] = await hre.ethers.getSigners();
  
  // Authorize voters for basic contract
  await confidentialVoting.authorizeVoter(voter1.address, { gasLimit: 200000 });
  await confidentialVoting.authorizeVoter(voter2.address, { gasLimit: 200000 });
  
  // Set voting power for advanced contract (this also authorizes them)
  const currentTime = Math.floor(Date.now() / 1000);
  const oneYear = 365 * 24 * 3600;
  
  await confidentialVotingAdvanced.updateVotingPower(voter1.address, 150, currentTime + oneYear, { gasLimit: 200000 });
  await confidentialVotingAdvanced.updateVotingPower(voter2.address, 75, currentTime + oneYear, { gasLimit: 200000 });
  
  console.log("✅ Test voters authorized with voting power");
  
  // Save deployment addresses and info
  const deploymentInfo = {
    network: hre.network.name,
    chainId: hre.network.config.chainId,
    contracts: {
      ConfidentialVoting: await confidentialVoting.getAddress(),
      ConfidentialVotingAdvanced: await confidentialVotingAdvanced.getAddress()
    },
    blockNumber: await hre.ethers.provider.getBlockNumber(),
    timestamp: new Date().toISOString()
  };
  
  const fs = require('fs');
  const path = require('path');

  // Save to root directory
  fs.writeFileSync(
    'deployment-info.json',
    JSON.stringify(deploymentInfo, null, 2)
  );

  // Copy to frontend directory
  const frontendContractsDir = path.join(__dirname, '../frontend-react/src/contracts');
  if (!fs.existsSync(frontendContractsDir)) {
    fs.mkdirSync(frontendContractsDir, { recursive: true });
  }

  // Copy deployment info
  fs.writeFileSync(
    path.join(frontendContractsDir, 'deployment-info.json'),
    JSON.stringify(deploymentInfo, null, 2)
  );

  // Copy contract ABIs
  const artifactsDir = path.join(__dirname, '../artifacts/contracts');

  fs.copyFileSync(
    path.join(artifactsDir, 'ConfidentialVoting.sol/ConfidentialVoting.json'),
    path.join(frontendContractsDir, 'ConfidentialVoting.json')
  );

  fs.copyFileSync(
    path.join(artifactsDir, 'ConfidentialVotingAdvanced.sol/ConfidentialVotingAdvanced.json'),
    path.join(frontendContractsDir, 'ConfidentialVotingAdvanced.json')
  );

  console.log("\n🎉 Deployment completed successfully!");
  console.log("📄 Deployment info saved to deployment-info.json");
  console.log("📦 Contract artifacts copied to frontend");
  
  // Display summary
  console.log("\n📊 Deployment Summary:");
  console.log(`Network: ${deploymentInfo.network}`);
  console.log(`Chain ID: ${deploymentInfo.chainId}`);
  console.log(`Block Number: ${deploymentInfo.blockNumber}`);
  console.log(`ConfidentialVoting: ${await confidentialVoting.getAddress()}`);
  console.log(`ConfidentialVotingAdvanced: ${await confidentialVotingAdvanced.getAddress()}`);
  
  return {
    confidentialVoting,
    confidentialVotingAdvanced
  };
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("❌ Deployment failed:", error);
      process.exit(1);
    });
}

module.exports = { main };