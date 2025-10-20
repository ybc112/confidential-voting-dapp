const hre = require("hardhat");
const fs = require('fs');

async function main() {
  console.log("🔍 Checking deployed contracts and proposals...\n");
  
  // Read deployment info
  const deploymentInfo = JSON.parse(fs.readFileSync('deployment-info.json', 'utf8'));
  
  console.log("📋 Deployment Info:");
  console.log(`Network: ${deploymentInfo.network}`);
  console.log(`Basic Contract: ${deploymentInfo.contracts.ConfidentialVoting}`);
  console.log(`Advanced Contract: ${deploymentInfo.contracts.ConfidentialVotingAdvanced}\n`);
  
  // Get contract instances
  const ConfidentialVoting = await hre.ethers.getContractFactory("ConfidentialVoting");
  const ConfidentialVotingAdvanced = await hre.ethers.getContractFactory("ConfidentialVotingAdvanced");
  
  const basicContract = ConfidentialVoting.attach(deploymentInfo.contracts.ConfidentialVoting);
  const advancedContract = ConfidentialVotingAdvanced.attach(deploymentInfo.contracts.ConfidentialVotingAdvanced);
  
  try {
    // Check basic contract
    console.log("🔍 Checking Basic Contract...");
    const basicCount = await basicContract.getProposalCount();
    console.log(`✅ Basic Proposal Count: ${basicCount.toString()}`);
    
    if (basicCount > 0) {
      for (let i = 1; i <= basicCount; i++) {
        const proposal = await basicContract.getProposal(i);
        console.log(`\n📝 Basic Proposal #${i}:`);
        console.log(`   Title: ${proposal.title}`);
        console.log(`   Description: ${proposal.description}`);
        console.log(`   Deadline: ${new Date(Number(proposal.deadline) * 1000).toLocaleString()}`);
        console.log(`   Finalized: ${proposal.finalized}`);
      }
    } else {
      console.log("   No basic proposals found.");
    }
  } catch (err) {
    console.error("❌ Error checking basic contract:", err.message);
  }
  
  try {
    // Check advanced contract
    console.log("\n🔍 Checking Advanced Contract...");
    const advancedCount = await advancedContract.getAdvancedProposalCount();
    console.log(`✅ Advanced Proposal Count: ${advancedCount.toString()}`);
    
    if (advancedCount > 0) {
      for (let i = 1; i <= advancedCount; i++) {
        const proposal = await advancedContract.getAdvancedProposal(i);
        console.log(`\n📝 Advanced Proposal #${i}:`);
        console.log(`   Title: ${proposal.title}`);
        console.log(`   Description: ${proposal.description}`);
        console.log(`   Deadline: ${new Date(Number(proposal.deadline) * 1000).toLocaleString()}`);
        console.log(`   Execution Delay: ${proposal.executionDelay.toString()} seconds`);
        console.log(`   Finalized: ${proposal.finalized}`);
        console.log(`   Executed: ${proposal.executed}`);
      }
    } else {
      console.log("   No advanced proposals found.");
    }
  } catch (err) {
    console.error("❌ Error checking advanced contract:", err.message);
  }
  
  // Check current block
  const blockNumber = await hre.ethers.provider.getBlockNumber();
  console.log(`\n⛓️  Current Block Number: ${blockNumber}`);
  console.log(`📅 Deployment Block: ${deploymentInfo.blockNumber}`);
  
  if (blockNumber < deploymentInfo.blockNumber) {
    console.log("\n⚠️  WARNING: Current block number is less than deployment block!");
    console.log("   This means the blockchain has been reset.");
    console.log("   You need to redeploy the contracts.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  });

