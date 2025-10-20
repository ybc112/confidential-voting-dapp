const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ConfidentialVoting", function () {
  let confidentialVoting;
  let owner;
  let voter1;
  let voter2;
  let voter3;

  beforeEach(async function () {
    [owner, voter1, voter2, voter3] = await ethers.getSigners();
    
    const ConfidentialVoting = await ethers.getContractFactory("ConfidentialVoting");
    confidentialVoting = await ConfidentialVoting.deploy();
    await confidentialVoting.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await confidentialVoting.owner()).to.equal(owner.address);
    });

    it("Should authorize the owner as voter", async function () {
      expect(await confidentialVoting.authorizedVoters(owner.address)).to.be.true;
    });
  });

  describe("Proposal Creation", function () {
    it("Should create a new proposal", async function () {
      const title = "Test Proposal";
      const description = "This is a test proposal";

      const tx = await confidentialVoting.createProposal(title, description);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      const expectedDeadline = block.timestamp + 7 * 24 * 3600;

      await expect(tx)
        .to.emit(confidentialVoting, "ProposalCreated")
        .withArgs(1, title, expectedDeadline);

      const proposal = await confidentialVoting.getProposal(1);
      expect(proposal.title).to.equal(title);
      expect(proposal.description).to.equal(description);
      expect(proposal.finalized).to.be.false;
    });

    it("Should fail to create proposal with empty title", async function () {
      await expect(confidentialVoting.createProposal("", "Description"))
        .to.be.revertedWith("Title cannot be empty");
    });

    it("Should fail to create proposal with empty description", async function () {
      await expect(confidentialVoting.createProposal("Title", ""))
        .to.be.revertedWith("Description cannot be empty");
    });

    it("Should only allow owner to create proposals", async function () {
      await expect(confidentialVoting.connect(voter1).createProposal("Title", "Description"))
        .to.be.reverted;
    });
  });

  describe("Voter Authorization", function () {
    it("Should authorize new voters", async function () {
      await expect(confidentialVoting.authorizeVoter(voter1.address))
        .to.emit(confidentialVoting, "VoterAuthorized")
        .withArgs(voter1.address);

      expect(await confidentialVoting.authorizedVoters(voter1.address)).to.be.true;
    });

    it("Should revoke voter authorization", async function () {
      await confidentialVoting.authorizeVoter(voter1.address);
      await expect(confidentialVoting.revokeVoter(voter1.address))
        .to.emit(confidentialVoting, "VoterRevoked")
        .withArgs(voter1.address);

      expect(await confidentialVoting.authorizedVoters(voter1.address)).to.be.false;
    });

    it("Should not allow revoking owner", async function () {
      await expect(confidentialVoting.revokeVoter(owner.address))
        .to.be.revertedWith("Cannot revoke owner");
    });
  });

  describe("Voting Process", function () {
    beforeEach(async function () {
      await confidentialVoting.createProposal("Test Proposal", "Test Description");
      await confidentialVoting.authorizeVoter(voter1.address);
    });

    it("Should allow authorized voters to cast encrypted votes", async function () {
      const encryptedVote = hre.ethers.hexlify(hre.ethers.randomBytes(32));
      
      await expect(confidentialVoting.connect(voter1).castVote(1, encryptedVote))
        .to.emit(confidentialVoting, "VoteCast")
        .withArgs(1, voter1.address, encryptedVote);

      expect(await confidentialVoting.hasVoted(1, voter1.address)).to.be.true;
    });

    it("Should prevent double voting", async function () {
      const encryptedVote = hre.ethers.hexlify(hre.ethers.randomBytes(32));
      
      await confidentialVoting.connect(voter1).castVote(1, encryptedVote);
      
      await expect(confidentialVoting.connect(voter1).castVote(1, encryptedVote))
        .to.be.revertedWith("Already voted");
    });

    it("Should prevent unauthorized voting", async function () {
      const encryptedVote = hre.ethers.hexlify(hre.ethers.randomBytes(32));
      
      await expect(confidentialVoting.connect(voter2).castVote(1, encryptedVote))
        .to.be.revertedWith("Not authorized to vote");
    });

    it("Should require encrypted vote data", async function () {
      await expect(confidentialVoting.connect(voter1).castVote(1, "0x"))
        .to.be.revertedWith("Encrypted vote required");
    });
  });

  describe("Proposal Finalization", function () {
    beforeEach(async function () {
      await confidentialVoting.createProposal("Test Proposal", "Test Description");
      await confidentialVoting.authorizeVoter(voter1.address);
      
      const encryptedVote = hre.ethers.hexlify(hre.ethers.randomBytes(32));
      await confidentialVoting.connect(voter1).castVote(1, encryptedVote);
    });

    it("Should allow finalizing proposal after voting period", async function () {
      // Increase time to after voting period
      await ethers.provider.send("evm_increaseTime", [7 * 24 * 3600 + 1]);
      await ethers.provider.send("evm_mine");

      await expect(confidentialVoting.finalizeProposal(1, 1, 0, 0))
        .to.emit(confidentialVoting, "ProposalFinalized")
        .withArgs(1, true, 1, 0);

      const results = await confidentialVoting.getVoteResults(1);
      expect(results.yesVotes).to.equal(1);
      expect(results.noVotes).to.equal(0);
      expect(results.passed).to.be.true;
    });

    it("Should fail to finalize before voting period ends", async function () {
      await expect(confidentialVoting.finalizeProposal(1, 1, 0, 0))
        .to.be.revertedWith("Voting period not ended");
    });

    it("Should only allow owner to finalize proposals", async function () {
      await ethers.provider.send("evm_increaseTime", [7 * 24 * 3600 + 1]);
      await ethers.provider.send("evm_mine");

      await expect(confidentialVoting.connect(voter1).finalizeProposal(1, 1, 0, 0))
        .to.be.reverted;
    });
  });

  describe("Utility Functions", function () {
    it("Should return correct proposal count", async function () {
      await confidentialVoting.createProposal("Proposal 1", "Description 1");
      await confidentialVoting.createProposal("Proposal 2", "Description 2");
      
      expect(await confidentialVoting.getProposalCount()).to.equal(2);
    });

    it("Should check if voting is active", async function () {
      await confidentialVoting.createProposal("Test Proposal", "Test Description");
      
      expect(await confidentialVoting.isVotingActive(1)).to.be.true;
      
      // Increase time to after voting period
      await ethers.provider.send("evm_increaseTime", [7 * 24 * 3600 + 1]);
      await ethers.provider.send("evm_mine");
      
      expect(await confidentialVoting.isVotingActive(1)).to.be.false;
    });

    it("Should return encrypted vote data", async function () {
      await confidentialVoting.createProposal("Test Proposal", "Test Description");
      await confidentialVoting.authorizeVoter(voter1.address);
      
      const encryptedVote = hre.ethers.hexlify(hre.ethers.randomBytes(32));
      await confidentialVoting.connect(voter1).castVote(1, encryptedVote);
      
      const storedVote = await confidentialVoting.getEncryptedVote(1, voter1.address);
      expect(storedVote).to.equal(encryptedVote);
    });
  });
});