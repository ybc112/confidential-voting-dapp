require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: { enabled: true, runs: 200 }
    }
  },
  networks: {
    hardhat: {
      chainId: 1337
    },
    localhost: {
      url: "http://127.0.0.1:8545"
    },
    fhevm: {
      url: process.env.FHE_RPC_URL || "",
      chainId: process.env.FHE_CHAIN_ID ? Number(process.env.FHE_CHAIN_ID) : undefined,
      accounts: process.env.FHE_PRIVATE_KEY ? [process.env.FHE_PRIVATE_KEY] : undefined
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  }
};