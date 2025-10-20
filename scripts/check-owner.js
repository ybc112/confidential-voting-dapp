const hre = require("hardhat");
const deploymentInfo = require("../deployment-info.json");

async function main() {
  console.log("🔍 Checking contract owners...\n");
  
  const [owner, voter1, voter2] = await hre.ethers.getSigners();
  
  console.log("📋 Available Accounts:");
  console.log(`Owner (Account 0): ${owner.address}`);
  console.log(`Voter1 (Account 1): ${voter1.address}`);
  console.log(`Voter2 (Account 2): ${voter2.address}\n`);
  
  // Get contract instances
  const ConfidentialVoting = await hre.ethers.getContractFactory("ConfidentialVoting");
  const basicContract = ConfidentialVoting.attach(deploymentInfo.contracts.ConfidentialVoting);
  
  const ConfidentialVotingAdvanced = await hre.ethers.getContractFactory("ConfidentialVotingAdvanced");
  const advancedContract = ConfidentialVotingAdvanced.attach(deploymentInfo.contracts.ConfidentialVotingAdvanced);
  
  // Check owners
  const basicOwner = await basicContract.owner();
  const advancedOwner = await advancedContract.owner();
  
  console.log("🔐 Contract Owners:");
  console.log(`Basic Contract Owner: ${basicOwner}`);
  console.log(`Advanced Contract Owner: ${advancedOwner}\n`);
  
  console.log("✅ To use admin functions, connect MetaMask to:");
  console.log(`   ${owner.address}`);
  console.log("\n💡 Or import this private key to MetaMask:");
  console.log(`   0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`);
  console.log("\n⚠️  WARNING: This is a test private key. NEVER use it on mainnet!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

