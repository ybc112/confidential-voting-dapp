// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title ConfidentialVotingAdvanced
 * @dev Advanced confidential voting with weighted voting and time-locked execution
 * @notice This contract extends the basic voting with additional security features
 */
contract ConfidentialVotingAdvanced is Ownable, ReentrancyGuard {
    using ECDSA for bytes32;
    
    struct AdvancedProposal {
        string title;
        string description;
        uint256 deadline;
        uint256 executionDelay; // Time delay before execution
        uint256 yesVotes;
        uint256 noVotes;
        uint256 abstainVotes;
        uint256 totalVotingPower;
        bool finalized;
        bool executed;
        mapping(address => bool) hasVoted;
        mapping(address => bytes) encryptedVote;
        mapping(address => uint256) votingPower; // Weighted voting power
        bytes32 resultHash; // Hash of decrypted results for verification
    }
    
    struct VoteSignature {
        bytes32 r;
        bytes32 s;
        uint8 v;
    }
    
    struct VotingPower {
        uint256 power;
        uint256 expiresAt;
        bool isActive;
    }
    
    // State variables
    mapping(uint256 => AdvancedProposal) public advancedProposals;
    uint256 public advancedProposalCounter;
    mapping(address => VotingPower) public voterPower;
    mapping(address => bool) public authorizedVoters;
    mapping(bytes32 => bool) public usedSignatures;
    
    uint256 public constant DEFAULT_VOTING_PERIOD = 7 days;
    uint256 public constant EXECUTION_DELAY = 2 days;
    uint256 public constant MIN_VOTING_POWER = 1;
    uint256 public constant MAX_VOTING_POWER = 1000;
    
    // Events
    event AdvancedProposalCreated(uint256 indexed proposalId, string title, uint256 deadline, uint256 executionDelay);
    event EncryptedVoteCast(uint256 indexed proposalId, address indexed voter, bytes encryptedVote, VoteSignature signature);
    event AdvancedProposalFinalized(uint256 indexed proposalId, bool passed, uint256 yesVotes, uint256 noVotes, bytes32 resultHash);
    event ProposalExecuted(uint256 indexed proposalId, address indexed executor);
    event VotingPowerUpdated(address indexed voter, uint256 power, uint256 expiresAt);
    event EmergencyPause(uint256 indexed proposalId);
    
    // Modifiers
    modifier onlyAuthorizedVoter() {
        require(authorizedVoters[msg.sender], "Not authorized to vote");
        require(voterPower[msg.sender].isActive && voterPower[msg.sender].expiresAt > block.timestamp, "Voting power expired");
        _;
    }
    
    modifier validAdvancedProposal(uint256 proposalId) {
        require(proposalId > 0 && proposalId <= advancedProposalCounter, "Invalid proposal ID");
        _;
    }
    
    modifier votingActiveAdvanced(uint256 proposalId) {
        require(block.timestamp < advancedProposals[proposalId].deadline, "Voting period ended");
        require(!advancedProposals[proposalId].finalized, "Proposal already finalized");
        _;
    }
    
    modifier canExecute(uint256 proposalId) {
        require(advancedProposals[proposalId].finalized, "Proposal not finalized");
        require(!advancedProposals[proposalId].executed, "Proposal already executed");
        require(block.timestamp >= advancedProposals[proposalId].deadline + advancedProposals[proposalId].executionDelay, "Execution delay not passed");
        _;
    }
    
    constructor() Ownable(msg.sender) {
        authorizedVoters[msg.sender] = true;
        voterPower[msg.sender] = VotingPower({
            power: 100,
            expiresAt: block.timestamp + 365 days,
            isActive: true
        });
    }
    
    /**
     * @dev Create an advanced proposal with execution delay
     * @param title Proposal title
     * @param description Proposal description
     * @param executionDelay Delay before execution (in seconds)
     */
    function createAdvancedProposal(
        string memory title,
        string memory description,
        uint256 executionDelay
    ) external onlyOwner returns (uint256) {
        require(bytes(title).length > 0, "Title cannot be empty");
        require(bytes(description).length > 0, "Description cannot be empty");
        require(executionDelay >= EXECUTION_DELAY, "Execution delay too short");
        
        advancedProposalCounter++;
        AdvancedProposal storage newProposal = advancedProposals[advancedProposalCounter];
        newProposal.title = title;
        newProposal.description = description;
        newProposal.deadline = block.timestamp + DEFAULT_VOTING_PERIOD;
        newProposal.executionDelay = executionDelay;
        newProposal.yesVotes = 0;
        newProposal.noVotes = 0;
        newProposal.abstainVotes = 0;
        newProposal.totalVotingPower = 0;
        newProposal.finalized = false;
        newProposal.executed = false;
        newProposal.resultHash = bytes32(0);
        
        emit AdvancedProposalCreated(advancedProposalCounter, title, newProposal.deadline, executionDelay);
        return advancedProposalCounter;
    }
    
    /**
     * @dev Cast an encrypted vote with cryptographic signature
     * @param proposalId ID of the proposal to vote on
     * @param encryptedVote Encrypted vote data
     * @param signature Cryptographic signature of the vote
     */
    function castEncryptedVote(
        uint256 proposalId,
        bytes calldata encryptedVote,
        VoteSignature calldata signature
    ) external validAdvancedProposal(proposalId) votingActiveAdvanced(proposalId) onlyAuthorizedVoter nonReentrant {
        require(!advancedProposals[proposalId].hasVoted[msg.sender], "Already voted");
        require(encryptedVote.length > 0, "Encrypted vote required");
        
        // Verify vote signature
        bytes32 voteHash = keccak256(abi.encodePacked(proposalId, msg.sender, encryptedVote));
        bytes32 ethSignedMessageHash = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", voteHash));
        address signer = ecrecover(ethSignedMessageHash, signature.v, signature.r, signature.s);
        require(signer == msg.sender, "Invalid vote signature");
        require(!usedSignatures[voteHash], "Signature already used");
        
        usedSignatures[voteHash] = true;
        
        AdvancedProposal storage proposal = advancedProposals[proposalId];
        proposal.hasVoted[msg.sender] = true;
        proposal.encryptedVote[msg.sender] = encryptedVote;
        proposal.votingPower[msg.sender] = voterPower[msg.sender].power;
        proposal.totalVotingPower += voterPower[msg.sender].power;
        
        emit EncryptedVoteCast(proposalId, msg.sender, encryptedVote, signature);
    }
    
    /**
     * @dev Update voter's voting power
     * @param voter Address of the voter
     * @param power Voting power amount
     * @param expiresAt Expiration timestamp
     */
    function updateVotingPower(address voter, uint256 power, uint256 expiresAt) external onlyOwner {
        require(voter != address(0), "Invalid voter address");
        require(power >= MIN_VOTING_POWER && power <= MAX_VOTING_POWER, "Invalid voting power");
        require(expiresAt > block.timestamp, "Expiration must be in future");
        
        voterPower[voter] = VotingPower({
            power: power,
            expiresAt: expiresAt,
            isActive: true
        });
        
        emit VotingPowerUpdated(voter, power, expiresAt);
    }
    
    /**
     * @dev End voting early (owner only)
     * @param proposalId ID of the proposal to end early
     */
    function endVotingEarly(uint256 proposalId) external validAdvancedProposal(proposalId) onlyOwner {
        require(!advancedProposals[proposalId].finalized, "Proposal already finalized");
        advancedProposals[proposalId].deadline = block.timestamp;
    }

    /**
     * @dev Finalize advanced proposal with result verification
     * @param proposalId ID of the proposal
     * @param yesVotes Number of yes votes (decrypted)
     * @param noVotes Number of no votes (decrypted)
     * @param abstainVotes Number of abstain votes (decrypted)
     * @param resultHash Hash of decrypted results for verification
     */
    function finalizeAdvancedProposal(
        uint256 proposalId,
        uint256 yesVotes,
        uint256 noVotes,
        uint256 abstainVotes,
        bytes32 resultHash
    ) external validAdvancedProposal(proposalId) onlyOwner nonReentrant {
        require(block.timestamp >= advancedProposals[proposalId].deadline, "Voting period not ended");
        require(!advancedProposals[proposalId].finalized, "Proposal already finalized");

        AdvancedProposal storage proposal = advancedProposals[proposalId];
        proposal.yesVotes = yesVotes;
        proposal.noVotes = noVotes;
        proposal.abstainVotes = abstainVotes;
        proposal.resultHash = resultHash;
        proposal.finalized = true;

        bool passed = (yesVotes > noVotes) && (yesVotes + noVotes + abstainVotes > 0);

        emit AdvancedProposalFinalized(proposalId, passed, yesVotes, noVotes, resultHash);
    }
    
    /**
     * @dev Execute a finalized proposal
     * @param proposalId ID of the proposal to execute
     */
    function executeProposal(uint256 proposalId) external validAdvancedProposal(proposalId) canExecute(proposalId) nonReentrant {
        advancedProposals[proposalId].executed = true;
        
        // In a real implementation, this would execute the proposal's actions
        // For now, we just mark it as executed
        
        emit ProposalExecuted(proposalId, msg.sender);
    }
    
    /**
     * @dev Emergency pause a proposal (for security purposes)
     * @param proposalId ID of the proposal to pause
     */
    function emergencyPause(uint256 proposalId) external validAdvancedProposal(proposalId) onlyOwner {
        require(!advancedProposals[proposalId].finalized, "Proposal already finalized");
        
        advancedProposals[proposalId].deadline = block.timestamp; // End voting immediately
        
        emit EmergencyPause(proposalId);
    }
    
    /**
     * @dev Verify vote integrity using stored hash
     * @param proposalId ID of the proposal
     * @param yesVotes Expected yes votes
     * @param noVotes Expected no votes
     * @param abstainVotes Expected abstain votes
     */
    function verifyVoteIntegrity(
        uint256 proposalId,
        uint256 yesVotes,
        uint256 noVotes,
        uint256 abstainVotes
    ) external view validAdvancedProposal(proposalId) returns (bool) {
        AdvancedProposal storage proposal = advancedProposals[proposalId];
        require(proposal.finalized, "Proposal not finalized");
        
        bytes32 computedHash = keccak256(abi.encodePacked(yesVotes, noVotes, abstainVotes));
        return computedHash == proposal.resultHash;
    }
    
    /**
     * @dev Get advanced proposal details
     * @param proposalId ID of the proposal
     */
    function getAdvancedProposal(uint256 proposalId) external view validAdvancedProposal(proposalId) 
        returns (
            string memory title,
            string memory description,
            uint256 deadline,
            uint256 executionDelay,
            bool finalized,
            bool executed
        ) {
        AdvancedProposal storage proposal = advancedProposals[proposalId];
        return (
            proposal.title,
            proposal.description,
            proposal.deadline,
            proposal.executionDelay,
            proposal.finalized,
            proposal.executed
        );
    }
    
    /**
     * @dev Get voter's power for a specific proposal
     * @param proposalId ID of the proposal
     * @param voter Address of the voter
     */
    function getVoterPower(uint256 proposalId, address voter) external view validAdvancedProposal(proposalId)
        returns (uint256) {
        return advancedProposals[proposalId].votingPower[voter];
    }

    /**
     * @dev Check if a voter has voted on a proposal
     * @param proposalId ID of the proposal
     * @param voter Address of the voter
     */
    function hasVoted(uint256 proposalId, address voter) external view validAdvancedProposal(proposalId)
        returns (bool) {
        return advancedProposals[proposalId].hasVoted[voter];
    }

    /**
     * @dev Get total advanced proposal count
     */
    function getAdvancedProposalCount() external view returns (uint256) {
        return advancedProposalCounter;
    }
}